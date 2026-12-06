import type { Pool } from 'pg';
import type { z } from 'zod/v4';

import { inTransaction } from '../../db.js';
import { wholePart, won } from '../../money.js';
import { requireRow } from '../../rows.js';
import { HttpError, serviceTimeZone } from '../../standard/http.js';
import type { Side } from '../pricing.js';
import {
  cashChange,
  openAccount,
  problemOf,
  quote,
  requireAccount,
  sameDecimal,
} from '../pricing.js';
import { saveSnapshot } from '../snapshots.js';
import {
  historyPage,
  type historyQuery,
  type journalQuery,
  type noteBody,
  type orderBody,
  type previewQuery,
} from './schema.js';

// #28 Order reads and writes: the SQL of the history, the journal, the notes, the preview and the order itself.
// The router only parses the request and calls these.

type OrderRow = {
  id: number;
  account_id: number;
  security_id: number;
  request_key: string;
  side: Side;
  quantity: string;
  price: string;
  currency: 'KRW' | 'USD';
  price_date: string;
  fx_rate: string | null;
  fx_date: string | null;
  amount_krw: string;
  fee_krw: string;
  tax_krw: string;
  cash_after_krw: string;
  note: string | null;
  review_note: string | null;
  created_at: Date;
  symbol: string;
  name: string | null;
};

type JournalRow = OrderRow & { realized_krw: string | null; current_krw: string | null };

const orderColumns = `o.id, o.account_id, o.security_id, o.request_key, o.side, o.quantity, o.price, o.currency,
  o.price_date, o.fx_rate, o.fx_date, o.amount_krw, o.fee_krw, o.tax_krw, o.cash_after_krw, o.note, o.review_note,
  o.created_at, s.symbol, s.name`;

// Won amounts stay within MAX_WON (and the 10^15 CHECK of 015), so they are exact as JSON numbers.
const toOrder = (row: OrderRow) => ({
  id: row.id,
  accountId: row.account_id,
  security: { id: row.security_id, symbol: row.symbol, name: row.name },
  side: row.side,
  quantity: row.quantity,
  price: row.price,
  currency: row.currency,
  priceDate: row.price_date,
  fxRate: row.fx_rate,
  fxDate: row.fx_date,
  amountKrw: won(row.amount_krw),
  feeKrw: won(row.fee_krw),
  taxKrw: won(row.tax_krw),
  cashAfterKrw: won(row.cash_after_krw),
  note: row.note,
  reviewNote: row.review_note,
  createdAt: row.created_at.toISOString(),
});

export async function listOrders(
  pool: Pool,
  accountId: number,
  query: z.infer<typeof historyQuery>,
) {
  await requireAccount(pool, accountId);
  const values: unknown[] = [accountId];
  const where = ['o.account_id = $1'];
  const add = (sql: (n: string) => string, value: unknown) => {
    values.push(value);
    where.push(sql(`$${values.length}`));
  };
  const day = `(o.created_at AT TIME ZONE '${serviceTimeZone}')::date`;
  if (query.from) add((n) => `${day} >= ${n}::date`, query.from);
  if (query.to) add((n) => `${day} <= ${n}::date`, query.to);
  if (query.securityId) add((n) => `o.security_id = ${n}`, query.securityId);
  if (query.before) add((n) => `o.id < ${n}`, query.before);
  // One more than a page tells whether there is a next one. Ids grow with each order, so they order them;
  // orders of one account are in a line behind its row lock, so an id never commits after a later one.
  const { rows } = await pool.query<OrderRow>(
    `SELECT ${orderColumns} FROM mock_orders o JOIN securities s ON s.id = o.security_id
     WHERE ${where.join(' AND ')} ORDER BY o.id DESC LIMIT ${historyPage + 1}`,
    values,
  );
  // Every security this account has traded, for the filter, whatever the other conditions are.
  const traded = await pool.query<{ id: number; symbol: string; name: string | null }>(
    `SELECT DISTINCT s.id, s.symbol, s.name FROM mock_orders o JOIN securities s ON s.id = o.security_id
     WHERE o.account_id = $1 ORDER BY s.name NULLS LAST, s.symbol`,
    [accountId],
  );
  return {
    orders: rows.slice(0, historyPage).map(toOrder),
    hasMore: rows.length > historyPage,
    securities: traded.rows.map((row) => ({ id: row.id, symbol: row.symbol, name: row.name })),
  };
}

// #293 The journal: every order with its notes and the result so far, newest first, a page at a time.
// - A buy that became a position (#307) and was sold shows that position's realized net gain.
// - Any other buy shows the gain if its shares were sold at the latest saved close (and rate), in SQL numeric.
// - A sale shows the realized gain of its position; a close-price sale (#52) has no cost basis of its own yet
//   (#295), so its result is null rather than a guess.
export async function listJournal(
  pool: Pool,
  accountId: number,
  query: z.infer<typeof journalQuery>,
) {
  await requireAccount(pool, accountId);
  const values: unknown[] = [accountId];
  let before = '';
  if (query.before) {
    values.push(query.before);
    before = 'AND o.id < $2';
  }
  const { rows } = await pool.query<JournalRow>(
    `SELECT ${orderColumns}, pos.net_gain_krw AS realized_krw,
            CASE WHEN o.side = 'buy' AND pos.closed_at IS NULL AND p.close IS NOT NULL
                      AND (o.currency = 'KRW' OR fx.fx_rate IS NOT NULL)
                 THEN round(o.quantity * p.close * coalesce(fx.fx_rate, 1)) - o.amount_krw - o.fee_krw
            END AS current_krw
     FROM mock_orders o
     JOIN securities s ON s.id = o.security_id
     LEFT JOIN mock_positions pos ON pos.buy_order_id = o.id OR pos.sell_order_id = o.id
     LEFT JOIN LATERAL (
       SELECT close FROM security_prices WHERE security_id = o.security_id ORDER BY trade_date DESC LIMIT 1
     ) p ON true
     LEFT JOIN LATERAL (
       SELECT fx_rate FROM fx_rates WHERE currency = 'USD' AND o.currency = 'USD'
       ORDER BY rate_date DESC LIMIT 1
     ) fx ON true
     WHERE o.account_id = $1 ${before} ORDER BY o.id DESC LIMIT ${historyPage + 1}`,
    values,
  );
  return {
    entries: rows.slice(0, historyPage).map((row) => ({
      ...toOrder(row),
      result:
        row.realized_krw !== null
          ? { kind: 'realized' as const, gainKrw: won(row.realized_krw) }
          : row.current_krw !== null
            ? { kind: 'current' as const, gainKrw: won(row.current_krw) }
            : null,
    })),
    hasMore: rows.length > historyPage,
  };
}

// #293 Write or change the note and the review note of one order. Only the sent fields change.
export async function saveNotes(
  pool: Pool,
  accountId: number,
  id: number,
  body: z.infer<typeof noteBody>,
) {
  const sets: string[] = [];
  const values: unknown[] = [id, accountId];
  if (body.note !== undefined) {
    values.push(body.note);
    sets.push(`note = $${values.length}`);
  }
  if (body.reviewNote !== undefined) {
    values.push(body.reviewNote);
    sets.push(`review_note = $${values.length}`);
  }
  const updated = await pool.query(
    `UPDATE mock_orders SET ${sets.join(', ')} WHERE id = $1 AND account_id = $2`,
    values,
  );
  if (!updated.rowCount) throw new HttpError(404, 'Order not found');
  const { rows } = await pool.query<OrderRow>(
    `SELECT ${orderColumns} FROM mock_orders o JOIN securities s ON s.id = o.security_id WHERE o.id = $1`,
    [id],
  );
  return { order: toOrder(requireRow(rows)) };
}

// What the order would do now, for the confirmation step. Nothing is saved.
export async function previewOrder(
  pool: Pool,
  accountId: number,
  query: z.infer<typeof previewQuery>,
  day: string,
) {
  const found = await openAccount(pool, accountId, false);
  const row = await quote(pool, found, Number(query.securityId), query.quantity, day);
  const problem = problemOf(found, row, query.side, query.quantity);
  const change = problem === null ? cashChange(row, query.side) : null;
  return {
    security: { id: row.id, symbol: row.symbol, name: row.name, currency: row.currency },
    side: query.side,
    quantity: query.quantity,
    price: row.close,
    priceDate: row.trade_date,
    priceStale: row.stale === true,
    fxRate: row.fx_rate,
    fxDate: row.rate_date,
    amountKrw: won(row.amount_krw),
    feeKrw: won(row.fee_krw),
    cashKrw: Number(found.cash_krw),
    cashAfterKrw: change === null ? null : Number(BigInt(found.cash_krw) + change),
    heldQuantity: row.held ?? '0',
    problem,
  };
}

/** Places the order (or replays the first one with the same request key); `day` is the one service date of it. */
export async function placeOrder(
  pool: Pool,
  accountId: number,
  body: z.infer<typeof orderBody>,
  day: string,
) {
  const result = await inTransaction(pool, async (client) => {
    // The account row lock puts orders of one account in a line, so a repeated request sees the first one.
    const found = await openAccount(client, accountId, true);
    const earlier = await client.query<OrderRow>(
      `SELECT ${orderColumns} FROM mock_orders o JOIN securities s ON s.id = o.security_id
       WHERE o.request_key = $1`,
      [body.requestKey],
    );
    const first = earlier.rows[0];
    if (first) {
      const same =
        first.account_id === accountId &&
        first.security_id === body.securityId &&
        first.side === body.side &&
        BigInt(wholePart(first.quantity)) === BigInt(body.quantity);
      if (!same) throw new HttpError(409, 'A different order was sent with the same order key');
      // A replay answers with what the first fill left, not the cash after later orders (#196).
      return { order: first, cashKrw: first.cash_after_krw, created: false };
    }

    const row = await quote(client, found, body.securityId, body.quantity, day);
    const problem = problemOf(found, row, body.side, body.quantity);
    if (problem !== null) throw new HttpError(409, problem);
    if (
      !sameDecimal(row.close, body.expectedPrice) ||
      row.trade_date !== body.expectedPriceDate ||
      !sameDecimal(row.fx_rate, body.expectedFxRate)
    ) {
      throw new HttpError(409, 'The quote changed. Review the order again');
    }

    const cash = await client.query<{ cash_krw: string }>(
      'UPDATE mock_accounts SET cash_krw = cash_krw + $2 WHERE id = $1 RETURNING cash_krw',
      [accountId, cashChange(row, body.side).toString()],
    );
    const cashAfter = requireRow(cash.rows).cash_krw;
    if (body.side === 'buy') {
      await client.query(
        `INSERT INTO mock_holdings (account_id, security_id, quantity, cost_krw) VALUES ($1, $2, $3, $4)
         ON CONFLICT (account_id, security_id) DO UPDATE SET
           quantity = mock_holdings.quantity + EXCLUDED.quantity,
           cost_krw = mock_holdings.cost_krw + EXCLUDED.cost_krw, updated_at = now()`,
        [accountId, body.securityId, body.quantity, (-cashChange(row, body.side)).toString()],
      );
    } else {
      // Selling every share removes the holding (a row never has quantity 0). Otherwise average cost: the
      // shares sold take their share of the cost with them.
      const emptied = await client.query(
        'DELETE FROM mock_holdings WHERE account_id = $1 AND security_id = $2 AND quantity = $3::numeric',
        [accountId, body.securityId, body.quantity],
      );
      if (!emptied.rowCount) {
        await client.query(
          `UPDATE mock_holdings SET quantity = quantity - $3::numeric,
             cost_krw = round(cost_krw * (quantity - $3::numeric) / quantity), updated_at = now()
           WHERE account_id = $1 AND security_id = $2`,
          [accountId, body.securityId, body.quantity],
        );
      }
    }
    const inserted = await client.query<{ id: number }>(
      `INSERT INTO mock_orders (account_id, security_id, request_key, side, quantity, price, currency,
         price_date, fx_rate, fx_date, amount_krw, fee_krw, cash_after_krw, note)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14) RETURNING id`,
      [
        accountId,
        body.securityId,
        body.requestKey,
        body.side,
        body.quantity,
        row.close,
        row.currency,
        row.trade_date,
        row.fx_rate,
        row.rate_date,
        row.amount_krw,
        row.fee_krw,
        cashAfter,
        body.note ?? null,
      ],
    );
    // The day's value for the return chart (#54), in the same transaction as the order.
    await saveSnapshot(client, accountId, day, day);
    const order = await client.query<OrderRow>(
      `SELECT ${orderColumns} FROM mock_orders o JOIN securities s ON s.id = o.security_id WHERE o.id = $1`,
      [requireRow(inserted.rows).id],
    );
    return { order: requireRow(order.rows), cashKrw: cashAfter, created: true };
  }).catch((error: unknown) => {
    // The same key sent at once for two accounts passes both account locks; the unique key stops one.
    const pg = error as { code?: unknown; constraint?: unknown } | null;
    if (pg?.code === '23505' && pg.constraint === 'mock_orders_request_key_key') {
      throw new HttpError(409, 'A different order was sent with the same order key');
    }
    throw error;
  });
  return { order: toOrder(result.order), cashKrw: Number(result.cashKrw), created: result.created };
}
