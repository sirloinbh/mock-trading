import type { Pool } from 'pg';

import { serviceDate } from '../standard/http.js';
import { addDays, datesToFetch, fetchFailureLevel, isWeekend, latestUsDate } from './dates.js';
import { krxMarkets, type PriceSources, SourceError, type TiingoSource } from './sources.js';
import {
  getState,
  markFailed,
  reserveCall,
  saveFx,
  saveKrxDay,
  saveUsCloses,
  saveUsName,
  saveUsTickers,
  stateSources,
  trackedUsSecurities,
  type UsSecurity,
} from './store.js';

// The daily fetch (docs/price-source.md): Korean closes, the USD rate, the weekly US list and the closes of
// tracked US securities. Each source asks from the day after its last checked date to its latest date, at
// most 10 days back. An empty answer is "no new values" and still counts as checked, except for the latest
// date: its values may simply not be out yet, so it is asked for again on the next run (#51 review).

export type PriceLog = (event: Record<string, unknown>) => void;

/** Tiingo allows 50 calls an hour. The daily fetch stops at 40 so screens keep 10 for immediate fetches. */
export const tiingoHourlyLimit = 50;
export const dailyTiingoLimit = 40;

const notConfigured = 'No quote source is configured';
/** Shown for a ticker Tiingo does not know. The state's `not_found` flag, not this text, is what is checked (#193). */
const notFoundNote = 'Not found at Tiingo';
/**
 * A ticker Tiingo did not know is asked for again 7 days later (#96). The daily run starts at about the same
 * time each day but not to the millisecond, so an hour less keeps the 7th day's run from just missing it.
 */
const notFoundRetryMs = 7 * 86_400_000 - 3_600_000;
/** Screens ask for one US security at most once an hour, so reopening it does not spend the limit (#96). */
export const screenRetryMs = 3_600_000;
const tickersEveryDays = 7;

const messageOf = (error: unknown) =>
  error instanceof SourceError ? error.message : 'Could not get or save the quote';
/** For the log only (never stored): a DB error's own text helps find the cause and holds no key. */
const errorText = (error: unknown) => (error instanceof Error ? error.message : String(error));

/** Runs every source once. `complete` is false when something should be retried in an hour. */
export async function runDailyFetch(pool: Pool, sources: PriceSources, now: Date, log: PriceLog) {
  const today = serviceDate(now);
  // Calls are recorded at the time they are made, not when the run started: a run slowed by timeouts must
  // not let its calls drop out of the hourly window early.
  const started = performance.now();
  const clock = () => new Date(now.getTime() + (performance.now() - started));
  let complete = true;
  const level = fetchFailureLevel(now);
  // #193 A failure, including a DB error while reading or saving a source's state, stays with that source:
  // it is logged and the run goes on with the next one. Recording it is best effort, since the DB may be
  // what failed.
  const failed = async (source: string, scope: string, error: unknown) => {
    const message = messageOf(error);
    complete = false;
    log({ level, event: 'price_fetch_failed', source, scope, message });
    await markFailed(pool, source, scope, message, now).catch((cause: unknown) =>
      log({ level, event: 'price_state_error', source, scope, message: errorText(cause) }),
    );
  };

  // Korean closes of day D come out around 08:00 of D+1, so the latest date is yesterday.
  const krx = sources.krx;
  if (!krx)
    log({ event: 'price_source_missing', source: stateSources.krx, message: notConfigured });
  else {
    for (const market of krxMarkets) {
      const latest = addDays(today, -1);
      try {
        const state = await getState(pool, stateSources.krx, market);
        for (const date of datesToFetch(state.checkedThrough, latest)) {
          const rows = await krx.daily(market, date);
          await saveKrxDay(
            pool,
            market,
            date,
            rows,
            krx.name,
            now,
            checks(date, latest, rows.length),
          );
        }
      } catch (error) {
        // The next run starts again from the first date not checked.
        await failed(stateSources.krx, market, error);
      }
    }
  }

  // The rate is published around 11:00 on business days, so the latest date is today.
  const fx = sources.fx;
  if (!fx) log({ event: 'price_source_missing', source: stateSources.fx, message: notConfigured });
  else {
    try {
      const state = await getState(pool, stateSources.fx, 'USD');
      for (const date of datesToFetch(state.checkedThrough, today)) {
        const rate = await fx.usd(date);
        await saveFx(pool, date, rate, fx.name, now, checks(date, today, rate === null ? 0 : 1));
      }
    } catch (error) {
      await failed(stateSources.fx, 'USD', error);
    }
  }

  const tiingo = sources.tiingo;
  if (!tiingo) {
    log({ event: 'price_source_missing', source: stateSources.tiingo, message: notConfigured });
    return { complete };
  }
  try {
    const list = await getState(pool, stateSources.tiingo, 'tickers');
    if (list.checkedThrough === null || list.checkedThrough <= addDays(today, -tickersEveryDays)) {
      await saveUsTickers(pool, await tiingo.tickers(), today, clock());
    }
  } catch (error) {
    await failed(stateSources.tiingo, 'tickers', error);
  }
  let tracked: UsSecurity[];
  try {
    tracked = await trackedUsSecurities(pool, now);
  } catch (error) {
    await failed(stateSources.tiingo, 'tracked', error);
    return { complete };
  }
  for (const security of tracked) {
    let result: UsFetchResult;
    try {
      result = await fetchUsCloses(pool, tiingo, security, clock(), dailyTiingoLimit);
    } catch (error) {
      // A DB error outside the call itself (state, call budget): this security waits for the retry.
      await failed(stateSources.tiingo, security.symbol, error);
      continue;
    }
    if (result === 'rate_limited') {
      log({ event: 'price_fetch_limited', source: stateSources.tiingo, scope: security.symbol });
      complete = false;
      break; // the rest waits for the next hourly retry
    }
    if (result === 'fetch_failed') complete = false;
    // 'known_missing' (asked within the last 7 days, still unknown) is skipped without a log line each day.
    if (result === 'fetch_failed' || result === 'not_found') {
      log({
        // An unknown ticker is not an outage and no retry would fix it.
        level: result === 'not_found' ? 'warn' : level,
        event: 'price_fetch_failed',
        source: stateSources.tiingo,
        scope: security.symbol,
        result,
      });
    }
  }
  return { complete };
}

/**
 * Whether `date` counts as checked: always for earlier dates (an empty answer there is a holiday), but the
 * latest date only once values came back, since they may not be published yet.
 */
function checks(date: string, latest: string, values: number) {
  return date < latest || values > 0;
}

/**
 * `known_missing`, `tried_recently` and `failed_recently` spend no call: the ticker was unknown within the last
 * 7 days, or (with `retryAfterMs`) it was asked for within that time and the answer was empty or failed.
 */
export type UsFetchResult =
  | 'saved'
  | 'up_to_date'
  | 'rate_limited'
  | 'fetch_failed'
  | 'not_found'
  | 'known_missing'
  | 'tried_recently'
  | 'failed_recently';

/** Closes of one US security for the dates it is missing, within the hourly call `limit`. */
export async function fetchUsCloses(
  pool: Pool,
  tiingo: TiingoSource,
  security: UsSecurity,
  now: Date,
  limit: number,
  retryAfterMs = 0,
): Promise<UsFetchResult> {
  const latest = latestUsDate(now);
  const state = await getState(pool, stateSources.tiingo, security.symbol);
  const dates = datesToFetch(state.checkedThrough, latest);
  const since =
    state.lastAttemptAt === null ? Infinity : now.getTime() - state.lastAttemptAt.getTime();
  // Checked before "up to date" so a reopen on the day of the 404 still says the ticker is missing.
  if (state.notFound && since < notFoundRetryMs) return 'known_missing';
  const firstDate = dates[0];
  if (firstDate === undefined) return 'up_to_date';
  if (since < retryAfterMs) return state.lastError === null ? 'tried_recently' : 'failed_recently';
  if (!(await reserveCall(pool, stateSources.tiingo, limit, now))) return 'rate_limited';
  try {
    const closes = await tiingo.closes(security.symbol, firstDate, latest);
    if (closes === null) {
      // Not retried: Tiingo does not know the ticker. The date is still checked so the next run moves on.
      await saveUsCloses(pool, security.id, security.symbol, [], latest, tiingo.name, now, {
        note: notFoundNote,
        notFound: true,
      });
      return 'not_found';
    }
    const inRange = closes.filter((close) => close.date >= firstDate && close.date <= latest);
    // A weekend has no US close, so an empty Saturday or Sunday is done; any other empty latest day may
    // just not be out yet and is asked for again (#51 review).
    const through =
      isWeekend(latest) || inRange.some((close) => close.date === latest)
        ? latest
        : addDays(latest, -1);
    await saveUsCloses(pool, security.id, security.symbol, inRange, through, tiingo.name, now);
  } catch (error) {
    await markFailed(pool, stateSources.tiingo, security.symbol, messageOf(error), now);
    return 'fetch_failed';
  }
  return 'saved';
}

/** The name of a US security, which the Tiingo list does not have. Best effort: failures leave it empty. */
export async function fetchUsName(
  pool: Pool,
  tiingo: TiingoSource,
  security: UsSecurity,
  now: Date,
) {
  if (security.name !== null) return;
  if (!(await reserveCall(pool, stateSources.tiingo, tiingoHourlyLimit, now))) return;
  try {
    const name = await tiingo.companyName(security.symbol);
    if (name !== null) await saveUsName(pool, security.id, name, now);
  } catch {
    // The symbol is shown instead; the next open of the detail tries again.
  }
}
