import { Router } from 'express';
import type { Pool } from 'pg';
import { z } from 'zod/v4';

import { HttpError, parseId } from '../standard/http.js';
import {
  fetchUsCloses,
  fetchUsName,
  type PriceLog,
  screenRetryMs,
  tiingoHourlyLimit,
} from './fetch.js';
import type { PriceSources } from './sources.js';
import { trackedDays, trackedUsLimit, trackingRoom, trackOpened } from './store.js';

// #51 Security search and quote API, used by the mock trading screens.
// Search reads the DB only. US securities are found by ticker; a US name is saved when the detail is first
// opened and is searchable from then on (2026-11-08 decision). Opening a US security that is not on the
// daily fetch fetches its recent closes right away (docs/price-source.md). Since #98 the GET is read-only and
// the screen opens a detail with POST .../view, which fetches and tracks.

/** "Delayed" means more than 5 calendar days since the close or rate date (docs/price-source.md). */
const staleAfterDays = 5;
const searchLimit = 20;

export const searchQuery = z.object({
  q: z
    .string({ error: 'Enter a search term' })
    .trim()
    .min(1, 'Enter a search term')
    .max(40, 'The search term must be 40 characters or fewer'),
});

export const closesQuery = z.object({
  from: z.iso.date({ error: 'Enter the start date as YYYY-MM-DD' }).optional(),
});

/** The most stored closes one answer holds: a bit over two years of trading days. */
const closesLimit = 600;

type SecurityRow = {
  id: number;
  market: string;
  symbol: string;
  name: string | null;
  kind: string;
  currency: 'KRW' | 'USD';
  active: boolean;
  close: string | null;
  trade_date: string | null;
  fetched_at: Date | null;
  stale: boolean | null;
};

const toSecurity = (row: SecurityRow) => ({
  id: row.id,
  market: row.market,
  symbol: row.symbol,
  name: row.name,
  kind: row.kind,
  currency: row.currency,
  // false: a Korean security missing from the KRX data for 10 market days (#97), or a US ticker that left the
  // Tiingo list. Not buyable, still sellable.
  active: row.active,
});

const toQuote = (row: SecurityRow) =>
  row.close === null || row.trade_date === null
    ? null
    : {
        close: row.close,
        currency: row.currency,
        tradeDate: row.trade_date,
        fetchedAt: row.fetched_at?.toISOString() ?? null,
        stale: row.stale === true,
      };

// The newest stored close of each security, with "delayed" decided against the service date ($1).
const withLatestClose = `
  SELECT s.id, s.market, s.symbol, s.name, s.kind, s.currency, s.active, s.viewed_at,
         p.close, p.trade_date, p.fetched_at, ($1::date - p.trade_date) > ${staleAfterDays} AS stale
  FROM securities s
  LEFT JOIN LATERAL (
    SELECT close, trade_date, fetched_at FROM security_prices
    WHERE security_id = s.id ORDER BY trade_date DESC LIMIT 1
  ) p ON true`;

/** `%`, `_` and `\` typed by the user match themselves in LIKE. */
const likeLiteral = (text: string) => text.replace(/[\\%_]/g, (char) => `\\${char}`);

type QuoteIssue =
  | 'not_configured'
  | 'rate_limited'
  | 'fetch_failed'
  | 'not_found'
  // #98 Not tracked: as many US securities as allowed are tracked already.
  | 'tracking_full';

type Options = { sources: PriceSources; today: () => string; now: () => Date; log: PriceLog };

export function pricesRouter(pool: Pool, { sources, today, now, log }: Options) {
  const router = Router();

  router.get('/securities', async (req, res) => {
    const { q } = searchQuery.parse(req.query);
    const literal = likeLiteral(q);
    const { rows } = await pool.query<SecurityRow>(
      `SELECT * FROM (${withLatestClose} WHERE s.active AND (s.symbol LIKE $2 || '%' OR s.name ILIKE '%' || $3 || '%')) found
       ORDER BY (symbol = $4) DESC, (symbol LIKE $2 || '%') DESC, currency, name NULLS LAST, symbol
       LIMIT ${searchLimit}`,
      [today(), likeLiteral(q.toUpperCase()), literal, q.toUpperCase()],
    );
    res.json({
      securities: rows.map((row) => ({ ...toSecurity(row), quote: toQuote(row) })),
    });
  });

  const read = async (id: number) =>
    (
      await pool.query<SecurityRow & { viewed_at: Date | null }>(
        `${withLatestClose} WHERE s.id = $2`,
        [today(), id],
      )
    ).rows[0];

  const detail = async (row: SecurityRow, issue: QuoteIssue | null) => {
    let fx = null;
    if (row.currency === 'USD') {
      const rate = await pool.query<{ fx_rate: string; rate_date: string; stale: boolean }>(
        `SELECT fx_rate, rate_date, ($1::date - rate_date) > ${staleAfterDays} AS stale
         FROM fx_rates WHERE currency = 'USD' ORDER BY rate_date DESC LIMIT 1`,
        [today()],
      );
      const latest = rate.rows[0];
      fx = latest
        ? { fxRate: latest.fx_rate, rateDate: latest.rate_date, stale: latest.stale }
        : null;
    }
    const quote = toQuote(row);
    return {
      security: toSecurity(row),
      quote,
      // Why there is no close, when a fetch was tried and failed. A security past the tracking limit says so
      // even with a stored close, since that close will not be updated.
      quoteIssue: quote === null || issue === 'tracking_full' ? issue : null,
      fx,
    };
  };

  // #38 The stored daily closes of one security, oldest first, from `from` (default: all, newest
  // ${closesLimit}). Only the close is stored (no open, high or low), so this is a line, not candles. Days
  // without a stored close are simply absent: the screen marks the gaps, nothing is filled in here.
  router.get('/securities/:id/closes', async (req, res) => {
    const id = parseId(req.params.id, 'security');
    const { from } = closesQuery.parse(req.query);
    const security = await pool.query<{ currency: 'KRW' | 'USD' }>(
      'SELECT currency FROM securities WHERE id = $1',
      [id],
    );
    if (!security.rows[0]) throw new HttpError(404, 'Security not found');
    const { rows } = await pool.query<{ trade_date: string; close: string }>(
      `SELECT trade_date, close::text AS close FROM (
         SELECT trade_date, close FROM security_prices
         WHERE security_id = $1 AND ($2::date IS NULL OR trade_date >= $2::date)
         ORDER BY trade_date DESC LIMIT ${closesLimit}
       ) newest ORDER BY trade_date`,
      [id, from ?? null],
    );
    res.json({
      currency: security.rows[0].currency,
      closes: rows.map((row) => ({ date: row.trade_date, close: row.close })),
    });
  });

  // #98 Reading a detail never calls a quote source or tracks the security: a link preview or a crawler
  // walking ids must not spend the Tiingo plan. The screen opens a detail with the POST below.
  router.get('/securities/:id', async (req, res) => {
    const row = await read(parseId(req.params.id, 'security'));
    if (!row) throw new HttpError(404, 'Security not found');
    res.json(await detail(row, null));
  });

  // Opening a detail on the screen: a US security off the daily fetch, or one still without any close, is
  // fetched now, and the security goes on the daily fetch for 30 days, within `trackedUsLimit`. #194 It is
  // tracked only after an answer that is not "not found", so an unknown ticker never takes a slot.
  router.post('/securities/:id/view', async (req, res) => {
    const id = parseId(req.params.id, 'security');
    const at = now();
    let row = await read(id);
    if (!row) throw new HttpError(404, 'Security not found');

    let issue: QuoteIssue | null = null;
    const tracked =
      row.viewed_at !== null && at.getTime() - row.viewed_at.getTime() < trackedDays * 86_400_000;
    const tiingo = sources.tiingo;
    const security = { id, symbol: row.symbol, name: row.name };
    let hasCloses = row.close !== null;
    let missing = false;
    // A new US security past the limit: the stored close, if any, without a call or tracking.
    const full = (await trackingRoom(pool, id, at)) === 'full';
    if (full) issue = 'tracking_full';
    else if (row.currency === 'USD' && (!tracked || !hasCloses)) {
      if (!tiingo) issue = 'not_configured';
      else {
        const result = await fetchUsCloses(
          pool,
          tiingo,
          security,
          at,
          tiingoHourlyLimit,
          screenRetryMs,
        );
        if (result === 'saved') hasCloses = true;
        if (result === 'rate_limited' || result === 'fetch_failed' || result === 'not_found') {
          issue = result;
          log({ event: 'price_fetch_now', symbol: row.symbol, result });
        }
        // No call this time: the last answer stands.
        if (result === 'known_missing') issue = 'not_found';
        if (result === 'failed_recently') issue = 'fetch_failed';
        missing = result === 'not_found' || result === 'known_missing';
      }
    }
    // Another open may have taken the last slot since the check above: then it is shown, not tracked.
    if (!full && !missing && !(await trackOpened(pool, id, at))) issue = 'tracking_full';
    if (issue === 'tracking_full') {
      log({ event: 'price_tracking_full', symbol: row.symbol, limit: trackedUsLimit });
    }
    // The name is fetched on any open while it is missing, but only for a ticker Tiingo has closes for,
    // so an unknown ticker does not spend a call on a sure 404.
    if (row.currency === 'USD' && tiingo && hasCloses && issue === null) {
      await fetchUsName(pool, tiingo, security, at);
    }
    row = (await read(id)) ?? row;
    res.json(await detail(row, issue));
  });

  return router;
}
