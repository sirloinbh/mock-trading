import type { Pool, PoolClient } from 'pg';

import { inTransaction } from '../db.js';
import { requireRow } from '../rows.js';
import {
  type KrxMarket,
  type KrxRow,
  SourceError,
  type UsClose,
  type UsTicker,
} from './sources.js';

// Reads and writes of the shared price tables (database/migrations/009_prices.sql). Times are passed in
// instead of using now(), so the schedule can be tested with a fixed clock.

type Db = Pool | PoolClient;

/** Names the fetch bookkeeping uses, independent of which implementation (real or fake) ran. */
export const stateSources = {
  krx: 'KRX',
  tiingo: 'TIINGO',
  fx: 'KOREAEXIM',
  job: 'DAILY_JOB',
} as const;

export type FetchState = {
  checkedThrough: string | null;
  lastAttemptAt: Date | null;
  lastError: string | null;
  /** The last answer said the source does not know the scope (a Tiingo 404), #193. */
  notFound: boolean;
};

/** A note kept with a checked date: its text, and whether it means "not found" (#193). */
export type CheckedNote = { note: string; notFound: boolean };

export async function getState(db: Db, source: string, scope: string): Promise<FetchState> {
  const { rows } = await db.query<{
    checked_through: string | null;
    last_attempt_at: Date | null;
    last_error: string | null;
    not_found: boolean;
  }>(
    `SELECT checked_through, last_attempt_at, last_error, not_found
     FROM price_fetch_state WHERE source = $1 AND scope = $2`,
    [source, scope],
  );
  return {
    checkedThrough: rows[0]?.checked_through ?? null,
    lastAttemptAt: rows[0]?.last_attempt_at ?? null,
    lastError: rows[0]?.last_error ?? null,
    notFound: rows[0]?.not_found ?? false,
  };
}

export async function markAttempt(db: Db, source: string, scope: string, now: Date) {
  await db.query(
    `INSERT INTO price_fetch_state (source, scope, last_attempt_at) VALUES ($1, $2, $3)
     ON CONFLICT (source, scope) DO UPDATE SET last_attempt_at = EXCLUDED.last_attempt_at`,
    [source, scope, now],
  );
}

/** `date` is covered (values saved or "no new values"). Never moves the checked date backwards. */
export async function markChecked(
  db: Db,
  source: string,
  scope: string,
  date: string,
  now: Date,
  note: CheckedNote | null = null,
) {
  await db.query(
    `INSERT INTO price_fetch_state (source, scope, checked_through, last_attempt_at, last_success_at, last_error,
                                    not_found)
     VALUES ($1, $2, $3, $4, $4, $5, $6)
     ON CONFLICT (source, scope) DO UPDATE SET
       checked_through = GREATEST(price_fetch_state.checked_through, EXCLUDED.checked_through),
       last_attempt_at = EXCLUDED.last_attempt_at,
       last_success_at = EXCLUDED.last_success_at,
       last_error = EXCLUDED.last_error,
       not_found = EXCLUDED.not_found`,
    [source, scope, date, now, note?.note ?? null, note?.notFound ?? false],
  );
}

export async function markFailed(
  db: Db,
  source: string,
  scope: string,
  message: string,
  now: Date,
) {
  await db.query(
    `INSERT INTO price_fetch_state (source, scope, last_attempt_at, last_error) VALUES ($1, $2, $3, $4)
     ON CONFLICT (source, scope) DO UPDATE SET
       last_attempt_at = EXCLUDED.last_attempt_at, last_error = EXCLUDED.last_error, not_found = false`,
    [source, scope, now, message.slice(0, 500)],
  );
}

/** One KRX market day: every security and its close, then (when `checked`) the checked date, in one transaction. */
export async function saveKrxDay(
  pool: Pool,
  market: KrxMarket,
  date: string,
  rows: KrxRow[],
  sourceName: string,
  now: Date,
  checked = true,
) {
  // A symbol twice in one statement would make ON CONFLICT touch a row twice; the last one wins.
  const unique = [...new Map(rows.map((row) => [row.symbol, row])).values()];
  await inTransaction(pool, async (client) => {
    if (unique.length > 0) {
      await client.query(
        `WITH input AS (
           SELECT * FROM unnest($1::text[], $2::text[], $3::numeric[]) AS t(symbol, name, close)
         ), saved AS (
           INSERT INTO securities (market, symbol, name, kind, currency, updated_at, krx_last_seen)
           SELECT $4, symbol, name, $5, 'KRW', $6, $7 FROM input
           ON CONFLICT (currency, symbol) DO UPDATE SET
             market = EXCLUDED.market, name = EXCLUDED.name, kind = EXCLUDED.kind, active = true,
             updated_at = EXCLUDED.updated_at,
             krx_last_seen = GREATEST(securities.krx_last_seen, EXCLUDED.krx_last_seen)
           RETURNING id, symbol
         )
         INSERT INTO security_prices (security_id, trade_date, close, currency, source, fetched_at)
         SELECT saved.id, $7, input.close, 'KRW', $8, $6 FROM saved JOIN input USING (symbol)
         ON CONFLICT (security_id, trade_date) DO UPDATE SET
           close = EXCLUDED.close, source = EXCLUDED.source, fetched_at = EXCLUDED.fetched_at`,
        [
          unique.map((row) => row.symbol),
          unique.map((row) => row.name),
          unique.map((row) => row.close),
          market,
          market === 'KRX_ETF' ? 'etf' : 'stock',
          now,
          date,
          sourceName,
        ],
      );
      await client.query(
        'INSERT INTO krx_market_days (market, trade_date) VALUES ($1, $2) ON CONFLICT DO NOTHING',
        [market, date],
      );
      await deactivateMissing(client, market, now);
    }
    if (checked) await markChecked(client, stateSources.krx, market, date, now);
  });
}

/** Market days a Korean security may be missing from the KRX data before it becomes inactive (#97). */
const krxMissingDays = 10;

/**
 * Marks inactive the securities of `market` missing from its last 10 market days: their last-seen day is before
 * the 10th most recent stored market day. Counting stored market days (not runs) keeps it the same however
 * often a day is fetched again, and judging by the newest days (not the day just saved) keeps an older day
 * saved late from bringing back a security that left (#97 review). A Korean security without a last-seen
 * day is never made inactive; every Korean security arrives through the KRX data, which sets it.
 */
async function deactivateMissing(client: PoolClient, market: KrxMarket, now: Date) {
  await client.query(
    `UPDATE securities SET active = false, updated_at = $2
     WHERE market = $1 AND currency = 'KRW' AND active
       AND krx_last_seen < (
         SELECT trade_date FROM krx_market_days WHERE market = $1
         ORDER BY trade_date DESC OFFSET $3 - 1 LIMIT 1
       )`,
    [market, now, krxMissingDays],
  );
}

/** A new US list shorter than this share of the active tickers is refused as a broken file. */
const minimumListShare = 0.5;

/**
 * The weekly US list: adds new tickers and marks the ones no longer in the file inactive (kept, because
 * prices and holdings may point at them). A list less than half as long as the active one is refused, so a
 * truncated file cannot hide most US securities from search.
 */
export async function saveUsTickers(pool: Pool, tickers: UsTicker[], today: string, now: Date) {
  await inTransaction(pool, async (client) => {
    const { rows } = await client.query<{ active: number }>(
      "SELECT count(*)::int AS active FROM securities WHERE currency = 'USD' AND active",
    );
    if (tickers.length < (rows[0]?.active ?? 0) * minimumListShare) {
      throw new SourceError(
        'The Tiingo security list is much shorter than usual, so it was not saved',
      );
    }
    if (tickers.length > 0) {
      const symbols = tickers.map((ticker) => ticker.symbol);
      await client.query(
        `INSERT INTO securities (market, symbol, kind, currency, updated_at)
         SELECT market, symbol, kind, 'USD', $4
         FROM unnest($1::text[], $2::text[], $3::text[]) AS t(symbol, market, kind)
         ON CONFLICT (currency, symbol) DO UPDATE SET
           market = EXCLUDED.market, kind = EXCLUDED.kind, active = true, updated_at = EXCLUDED.updated_at`,
        [
          symbols,
          tickers.map((ticker) => ticker.market),
          tickers.map((ticker) => ticker.kind),
          now,
        ],
      );
      await client.query(
        // An anti-join, not `symbol <> ALL($1)`, which compares each row with the whole list (#194).
        `UPDATE securities s SET active = false, updated_at = $2
         WHERE s.currency = 'USD' AND s.active
           AND NOT EXISTS (SELECT 1 FROM unnest($1::text[]) AS t(symbol) WHERE t.symbol = s.symbol)`,
        [symbols, now],
      );
    }
    await markChecked(client, stateSources.tiingo, 'tickers', today, now);
  });
}

/** US closes of one security, then its checked date (`checkedThrough`, chosen by the caller). */
export async function saveUsCloses(
  pool: Pool,
  securityId: number,
  symbol: string,
  closes: UsClose[],
  checkedThrough: string,
  sourceName: string,
  now: Date,
  note: CheckedNote | null = null,
) {
  await inTransaction(pool, async (client) => {
    if (closes.length > 0) {
      await client.query(
        `INSERT INTO security_prices (security_id, trade_date, close, currency, source, fetched_at)
         SELECT $1, trade_date, close, 'USD', $4, $5
         FROM unnest($2::date[], $3::numeric[]) AS t(trade_date, close)
         ON CONFLICT (security_id, trade_date) DO UPDATE SET
           close = EXCLUDED.close, source = EXCLUDED.source, fetched_at = EXCLUDED.fetched_at`,
        [securityId, closes.map((c) => c.date), closes.map((c) => c.close), sourceName, now],
      );
    }
    await markChecked(client, stateSources.tiingo, symbol, checkedThrough, now, note);
  });
}

export async function saveUsName(db: Db, securityId: number, name: string, now: Date) {
  await db.query('UPDATE securities SET name = $2, updated_at = $3 WHERE id = $1', [
    securityId,
    name,
    now,
  ]);
}

export async function saveFx(
  pool: Pool,
  date: string,
  rate: string | null,
  sourceName: string,
  now: Date,
  checked = true,
) {
  await inTransaction(pool, async (client) => {
    if (rate !== null) {
      await client.query(
        `INSERT INTO fx_rates (currency, rate_date, fx_rate, source, fetched_at) VALUES ('USD', $1, $2, $3, $4)
         ON CONFLICT (currency, rate_date) DO UPDATE SET
           fx_rate = EXCLUDED.fx_rate, source = EXCLUDED.source, fetched_at = EXCLUDED.fetched_at`,
        [date, rate, sourceName, now],
      );
    }
    if (checked) await markChecked(client, stateSources.fx, 'USD', date, now);
  });
}

/** Days a US security stays on the daily fetch after its detail screen was opened. */
export const trackedDays = 30;

export type UsSecurity = { id: number; symbol: string; name: string | null };

/**
 * US securities the daily fetch covers: the ones opened in the last 30 days (#51), and the ones the open mock trading
 * account holds (#53). (money-ledger also tracked securities linked to portfolio assets; this app has none.)
 */
export async function trackedUsSecurities(db: Db, now: Date): Promise<UsSecurity[]> {
  const { rows } = await db.query<{ id: number; symbol: string; name: string | null }>(
    `SELECT id, symbol, name FROM securities s WHERE ${trackedUs} ORDER BY symbol`,
    [now, trackedDays],
  );
  return rows.map((row) => ({ id: row.id, symbol: row.symbol, name: row.name }));
}

// Alias `s` is a security; $1 is now and $2 the tracked days.
const trackedUs = `s.currency = 'USD' AND (
  s.viewed_at > $1::timestamptz - make_interval(days => $2)
  OR EXISTS (SELECT 1 FROM mock_holdings h JOIN mock_accounts a ON a.id = h.account_id
             WHERE h.security_id = s.id AND a.closed_at IS NULL)
)`;

/**
 * #98 At most this many US securities are tracked at once, below Tiingo's free 500 tickers a month, so opening
 * many details (no login yet) cannot use up the plan.
 */
export const trackedUsLimit = 450;

/** How opening a security relates to the tracking limit, read without a lock. */
export type TrackingRoom = 'not_counted' | 'tracked' | 'room' | 'full';

/**
 * #194 `not_counted` for a Korean security (the limit is for US ones), `tracked` for a US security already on the
 * daily fetch, else whether one more fits. A hint only: `trackOpened` decides under its lock.
 */
export async function trackingRoom(db: Db, id: number, now: Date): Promise<TrackingRoom> {
  const { rows } = await db.query<{ usd: boolean; tracked: boolean }>(
    `SELECT currency = 'USD' AS usd, EXISTS (SELECT 1 FROM securities s WHERE s.id = $3 AND ${trackedUs}) AS tracked
     FROM securities WHERE id = $3`,
    [now, trackedDays, id],
  );
  const row = rows[0];
  if (!row?.usd) return 'not_counted';
  if (row.tracked) return 'tracked';
  const count = await db.query<{ count: number }>(
    `SELECT count(*)::int AS count FROM securities s WHERE ${trackedUs}`,
    [now, trackedDays],
  );
  return requireRow(count.rows).count >= trackedUsLimit ? 'full' : 'room';
}

/**
 * Puts a security opened on a screen on the daily fetch for 30 days. A US security that is not tracked yet is
 * refused (false) once `trackedUsLimit` are; a tracked one is extended. #194 Only a new US security takes the lock
 * and counts, so concurrent new ones count one after another; Korean and already-tracked ones just update.
 */
export async function trackOpened(pool: Pool, id: number, now: Date) {
  const room = await trackingRoom(pool, id, now);
  if (room === 'not_counted' || room === 'tracked') {
    await pool.query('UPDATE securities SET viewed_at = $2 WHERE id = $1', [id, now]);
    return true;
  }
  return inTransaction(pool, async (client) => {
    await client.query("SELECT pg_advisory_xact_lock(hashtext('tracked_us_securities'))");
    const { rows } = await client.query<{ usd: boolean; tracked: boolean; count: number }>(
      `SELECT currency = 'USD' AS usd,
              EXISTS (SELECT 1 FROM securities s WHERE s.id = $3 AND ${trackedUs}) AS tracked,
              (SELECT count(*)::int FROM securities s WHERE ${trackedUs}) AS count
       FROM securities WHERE id = $3`,
      [now, trackedDays, id],
    );
    const row = rows[0];
    if (row?.usd && !row.tracked && row.count >= trackedUsLimit) return false;
    await client.query('UPDATE securities SET viewed_at = $2 WHERE id = $1', [id, now]);
    return true;
  });
}

/**
 * Takes one call from a rate-limited source if fewer than `limit` were made in the last hour, counting every
 * caller. The daily fetch asks with a lower limit than screens do, which keeps calls free for them.
 */
export async function reserveCall(pool: Pool, source: string, limit: number, now: Date) {
  return inTransaction(pool, async (client) => {
    await client.query('SELECT pg_advisory_xact_lock(hashtext($1))', [`price_api_calls:${source}`]);
    await client.query(
      `DELETE FROM price_api_calls WHERE source = $1 AND called_at < $2::timestamptz - interval '1 day'`,
      [source, now],
    );
    const { rows } = await client.query<{ calls: number }>(
      `SELECT count(*)::int AS calls FROM price_api_calls
       WHERE source = $1 AND called_at > $2::timestamptz - interval '1 hour'`,
      [source, now],
    );
    if ((rows[0]?.calls ?? 0) >= limit) return false;
    await client.query('INSERT INTO price_api_calls (source, called_at) VALUES ($1, $2)', [
      source,
      now,
    ]);
    return true;
  });
}
