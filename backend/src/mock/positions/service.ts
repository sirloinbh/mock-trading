import { randomUUID } from 'node:crypto';

import type { Pool } from 'pg';
import type { z } from 'zod/v4';

import { inTransaction } from '../../db.js';
import { won } from '../../money.js';
import type { KisSource } from '../../prices/kis.js';
import { requireRow } from '../../rows.js';
import { HttpError } from '../../standard/http.js';
import { dayTradeCheckLeft, noDayTradeCheckLeft } from '../day-trade-hours.js';
import {
  allInQuantity,
  amountsOf,
  type Db,
  maxWon,
  openAccount,
  requireAccount,
  sameDecimal,
  type SecurityKind,
} from '../pricing.js';
import { liveQuote } from '../quotes.js';
import { saveSnapshot } from '../snapshots.js';
import type { buyBody } from './schema.js';

// #307 Mock investing v2: positions bought all-in at the best ask and sold at the best bid (#305 order book).
// - All-in quantity = the most whole shares whose amount plus buy fee fits the cash, found in SQL numeric:
//   amount = round(quantity × ask), fee = round(amount × account fee rate).
// - A sale takes the best bid and costs the commission (account fee rate) and the securities transaction tax:
//   tax = round(amount × 0.2%), or 0 for an ETF (#146). The cash gained is amount − fee − tax.
// - A position starts `undecided`; the user (or a rule) chooses `day_trade` or `long_hold` once, and the time
//   and the way it was chosen are kept. #309 sells day trades, #310 asks about long holds each morning.
// - The close-price orders of #52 stay as they are: this file adds a second way to fill, marked 'book'.

const closedShown = 20;

/** The open positions, then the latest closed ones. */
export async function listPositions(pool: Pool, accountId: number) {
  await requireAccount(pool, accountId);
  const { rows } = await pool.query<PositionRow>(
    `${positionSelect} WHERE p.account_id = $1 AND (p.closed_at IS NULL
       OR p.id IN (SELECT id FROM mock_positions WHERE account_id = $1 AND closed_at IS NOT NULL
                   ORDER BY closed_at DESC, id DESC LIMIT ${closedShown}))
     ORDER BY p.closed_at DESC NULLS FIRST, p.id DESC`,
    [accountId],
  );
  return { positions: rows.map(toPosition) };
}

type PositionRow = {
  id: number;
  account_id: number;
  security_id: number;
  symbol: string;
  name: string | null;
  kind: SecurityKind;
  quantity: string;
  strategy: 'undecided' | 'day_trade' | 'long_hold';
  strategy_chosen_at: Date | null;
  strategy_source: string | null;
  opened_at: Date;
  closed_at: Date | null;
  buy_price: string;
  buy_amount: string;
  buy_fee: string;
  exit_reason: 'take_profit' | 'stop_loss' | 'manual' | null;
  net_gain_krw: string | null;
  net_gain_pct: string | null;
  carried_over_at: Date | null;
  sell_price: string | null;
  sell_amount: string | null;
  sell_fee: string | null;
  sell_tax: string | null;
};

const positionSelect = `
  SELECT p.id, p.account_id, p.security_id, s.symbol, s.name, s.kind, p.quantity, p.strategy, p.strategy_chosen_at,
         p.strategy_source, p.opened_at, p.closed_at, p.exit_reason, p.net_gain_krw, p.net_gain_pct,
         p.carried_over_at,
         b.price AS buy_price, b.amount_krw AS buy_amount, b.fee_krw AS buy_fee,
         e.price AS sell_price, e.amount_krw AS sell_amount, e.fee_krw AS sell_fee, e.tax_krw AS sell_tax
  FROM mock_positions p
  JOIN securities s ON s.id = p.security_id
  JOIN mock_orders b ON b.id = p.buy_order_id
  LEFT JOIN mock_orders e ON e.id = p.sell_order_id`;

const iso = (date: Date | null) => (date === null ? null : date.toISOString());

export const toPosition = (row: PositionRow) => ({
  id: row.id,
  accountId: row.account_id,
  security: { id: row.security_id, symbol: row.symbol, name: row.name },
  quantity: row.quantity,
  strategy: row.strategy,
  strategyChosenAt: iso(row.strategy_chosen_at),
  strategySource: row.strategy_source,
  openedAt: row.opened_at.toISOString(),
  closedAt: iso(row.closed_at),
  carriedOverAt: iso(row.carried_over_at),
  exitReason: row.exit_reason,
  netGainKrw: row.net_gain_krw === null ? null : won(row.net_gain_krw),
  netGainPct: row.net_gain_pct,
  buy: { price: row.buy_price, amountKrw: won(row.buy_amount), feeKrw: won(row.buy_fee) },
  sell:
    row.sell_price === null
      ? null
      : {
          price: row.sell_price,
          amountKrw: won(row.sell_amount),
          feeKrw: won(row.sell_fee),
          taxKrw: won(row.sell_tax),
        },
});

async function positionById(db: Db, id: number) {
  const { rows } = await db.query<PositionRow>(`${positionSelect} WHERE p.id = $1`, [id]);
  return rows[0];
}

/** The position a write just made or locked, which must exist. */
async function requirePosition(db: Db, id: number) {
  const position = await positionById(db, id);
  if (!position) throw new HttpError(404, 'Position not found');
  return position;
}

async function koreanSecurity(db: Db, id: number) {
  const { rows } = await db.query<{
    symbol: string;
    name: string | null;
    kind: SecurityKind;
    active: boolean;
    currency: string;
  }>('SELECT symbol, name, kind, active, currency FROM securities WHERE id = $1', [id]);
  const found = rows[0];
  if (!found) throw new HttpError(404, 'Security not found');
  if (found.currency !== 'KRW') {
    throw new HttpError(409, 'All-in orders are only available for Korean securities');
  }
  if (!found.active) throw new HttpError(409, 'Trading is halted for this security');
  return found;
}

/** The best ask of a live quote, or a 409 when the book has none. */
async function bestAsk(kis: KisSource | undefined, symbol: string) {
  const quote = await liveQuote(kis, symbol);
  const ask = quote.asks[0]?.price;
  if (!ask) throw new HttpError(409, 'There is no ask in the order book right now');
  return { ask, readAt: quote.readAt };
}

/** What an all-in buy would do now, nothing saved. `problem` says why it cannot fill. */
export async function previewAllIn(
  pool: Pool,
  accountId: number,
  securityId: number,
  kis?: KisSource,
) {
  const account = await openAccount(pool, accountId, false);
  const security = await koreanSecurity(pool, securityId);
  const { ask, readAt } = await bestAsk(kis, security.symbol);
  const quantity = await allInQuantity(pool, account.cash_krw, ask, account.fee_rate);
  const amounts =
    quantity === null
      ? null
      : await amountsOf(pool, quantity, ask, account.fee_rate, security.kind);
  const total = amounts === null ? null : BigInt(amounts.amount) + BigInt(amounts.fee);
  return {
    security: { id: securityId, symbol: security.symbol, name: security.name },
    ask,
    readAt,
    quantity,
    amountKrw: amounts === null ? null : won(amounts.amount),
    feeKrw: amounts === null ? null : won(amounts.fee),
    cashKrw: Number(account.cash_krw),
    cashAfterKrw: total === null ? null : Number(BigInt(account.cash_krw) - total),
    problem:
      quantity === null
        ? 'Not enough cash for one share at the best ask'
        : total !== null && total > maxWon
          ? 'The order amount is too large'
          : null,
  };
}

/**
 * Buys all-in at the best ask. A repeated request key returns the first position.
 * @public Called by the pick job (#308) and the chatbot (#312) as well as the route.
 */
export async function buyAllIn(
  pool: Pool,
  kis: KisSource | undefined,
  today: () => string,
  accountId: number,
  body: z.infer<typeof buyBody>,
) {
  const earlierPosition = async (db: Db) => {
    const { rows } = await db.query<{ id: number; account_id: number; security_id: number }>(
      `SELECT p.id, p.account_id, p.security_id FROM mock_orders o
       JOIN mock_positions p ON p.buy_order_id = o.id WHERE o.request_key = $1`,
      [body.requestKey],
    );
    const first = rows[0];
    if (!first) return undefined;
    if (first.account_id !== accountId || first.security_id !== body.securityId) {
      throw new HttpError(409, 'A different order was sent with the same order key');
    }
    return await positionById(db, first.id);
  };
  // A replay answers with the first fill even if the market closed since, so it is read before the quote.
  const replay = await earlierPosition(pool);
  if (replay) return { position: replay, created: false };

  const security = await koreanSecurity(pool, body.securityId);
  // The quote is read before the transaction, so no row lock is held while KIS answers.
  const { ask } = await bestAsk(kis, security.symbol);
  if (!sameDecimal(ask, body.expectedAsk)) {
    throw new HttpError(409, 'The best ask changed. Review the order again');
  }
  const day = today();

  return inTransaction(pool, async (client) => {
    const account = await openAccount(client, accountId, true);
    const again = await earlierPosition(client);
    if (again) return { position: again, created: false };

    const quantity = await allInQuantity(client, account.cash_krw, ask, account.fee_rate);
    if (quantity === null)
      throw new HttpError(409, 'Not enough cash for one share at the best ask');
    const amounts = await amountsOf(client, quantity, ask, account.fee_rate, security.kind);
    const total = BigInt(amounts.amount) + BigInt(amounts.fee);
    const held = await client.query<{ cost_krw: string }>(
      'SELECT cost_krw FROM mock_holdings WHERE account_id = $1 AND security_id = $2',
      [accountId, body.securityId],
    );
    if (total > maxWon || BigInt(held.rows[0]?.cost_krw ?? '0') + total > maxWon) {
      throw new HttpError(409, 'The order amount is too large');
    }

    const cash = await client.query<{ cash_krw: string }>(
      'UPDATE mock_accounts SET cash_krw = cash_krw - $2 WHERE id = $1 RETURNING cash_krw',
      [accountId, total.toString()],
    );
    await client.query(
      `INSERT INTO mock_holdings (account_id, security_id, quantity, cost_krw) VALUES ($1, $2, $3, $4)
       ON CONFLICT (account_id, security_id) DO UPDATE SET
         quantity = mock_holdings.quantity + EXCLUDED.quantity,
         cost_krw = mock_holdings.cost_krw + EXCLUDED.cost_krw, updated_at = now()`,
      [accountId, body.securityId, quantity, total.toString()],
    );
    const order = await client.query<{ id: number }>(
      `INSERT INTO mock_orders (account_id, security_id, request_key, side, quantity, price, currency,
         price_date, amount_krw, fee_krw, cash_after_krw, fill_source)
       VALUES ($1, $2, $3, 'buy', $4, $5, 'KRW', $6, $7, $8, $9, 'book') RETURNING id`,
      [
        accountId,
        body.securityId,
        body.requestKey,
        quantity,
        ask,
        day,
        amounts.amount,
        amounts.fee,
        requireRow(cash.rows).cash_krw,
      ],
    );
    const position = await client.query<{ id: number }>(
      `INSERT INTO mock_positions (account_id, security_id, buy_order_id, quantity) VALUES ($1, $2, $3, $4)
       RETURNING id`,
      [accountId, body.securityId, requireRow(order.rows).id, quantity],
    );
    await saveSnapshot(client, accountId, day, day);
    return { position: await requirePosition(client, requireRow(position.rows).id), created: true };
  });
}

/**
 * Sells a whole open position at the best bid, with commission and transaction tax. Used by the day trade
 * rule (#309), the morning keep-or-sell answer (#310) and the user's "Sell now" (#143). A position that is already closed is a 409, so a
 * repeated call never sells twice.
 */
export async function sellPosition(
  pool: Pool,
  kis: KisSource | undefined,
  today: () => string,
  positionId: number,
  // #309 Why it is sold: the day trade rule passes 'take_profit' or 'stop_loss'; any other sale is 'manual'.
  reason: 'take_profit' | 'stop_loss' | 'manual' = 'manual',
) {
  const open = await positionById(pool, positionId);
  if (!open) throw new HttpError(404, 'Position not found');
  if (open.closed_at !== null) throw new HttpError(409, 'This position is already sold');
  const quote = await liveQuote(kis, open.symbol);
  const bid = quote.bids[0]?.price;
  if (!bid) throw new HttpError(409, 'There is no bid in the order book right now');
  const day = today();

  return inTransaction(pool, async (client) => {
    // The account row lock first (the same order as a buy), then the position.
    const account = await openAccount(client, open.account_id, true);
    const locked = await client.query<{ closed_at: Date | null; quantity: string }>(
      'SELECT closed_at, quantity FROM mock_positions WHERE id = $1 FOR UPDATE',
      [positionId],
    );
    const lockedRow = requireRow(locked.rows);
    if (lockedRow.closed_at !== null) {
      throw new HttpError(409, 'This position is already sold');
    }
    const quantity = lockedRow.quantity;
    const amounts = await amountsOf(client, quantity, bid, account.fee_rate, open.kind);
    const gain = BigInt(amounts.amount) - BigInt(amounts.fee) - BigInt(amounts.tax);
    if (BigInt(account.cash_krw) + gain > maxWon) {
      throw new HttpError(409, 'The account cash limit would be exceeded');
    }
    const emptied = await client.query(
      'DELETE FROM mock_holdings WHERE account_id = $1 AND security_id = $2 AND quantity = $3::numeric',
      [open.account_id, open.security_id, quantity],
    );
    if (!emptied.rowCount) {
      const reduced = await client.query(
        `UPDATE mock_holdings SET quantity = quantity - $3::numeric,
           cost_krw = round(cost_krw * (quantity - $3::numeric) / quantity), updated_at = now()
         WHERE account_id = $1 AND security_id = $2 AND quantity > $3::numeric`,
        [open.account_id, open.security_id, quantity],
      );
      if (!reduced.rowCount) {
        throw new HttpError(409, 'The shares of this position are no longer held');
      }
    }
    const cash = await client.query<{ cash_krw: string }>(
      'UPDATE mock_accounts SET cash_krw = cash_krw + $2 WHERE id = $1 RETURNING cash_krw',
      [open.account_id, gain.toString()],
    );
    const order = await client.query<{ id: number }>(
      `INSERT INTO mock_orders (account_id, security_id, request_key, side, quantity, price, currency,
         price_date, amount_krw, fee_krw, tax_krw, cash_after_krw, fill_source)
       VALUES ($1, $2, $3, 'sell', $4, $5, 'KRW', $6, $7, $8, $9, $10, 'book') RETURNING id`,
      [
        open.account_id,
        open.security_id,
        randomUUID(),
        quantity,
        bid,
        day,
        amounts.amount,
        amounts.fee,
        amounts.tax,
        requireRow(cash.rows).cash_krw,
      ],
    );
    // The net gain is worked out in SQL numeric from the two orders: cash after fee and tax minus the buy cost.
    await client.query(
      `UPDATE mock_positions p SET sell_order_id = $2, closed_at = now(), exit_reason = $3,
         net_gain_krw = x.net, net_gain_pct = round(x.net::numeric * 100 / x.cost, 2)
       FROM (SELECT (s.amount_krw - s.fee_krw - s.tax_krw) - (b.amount_krw + b.fee_krw) AS net,
                    (b.amount_krw + b.fee_krw) AS cost
             FROM mock_positions q
             JOIN mock_orders b ON b.id = q.buy_order_id
             JOIN mock_orders s ON s.id = $2
             WHERE q.id = $1) x
       WHERE p.id = $1`,
      [positionId, requireRow(order.rows).id, reason],
    );
    // #143 A sale by hand also ends today's keep-or-sell question, so nobody is asked about a sold position.
    await client.query(
      `UPDATE mock_position_questions SET status = 'sold', answered_at = coalesce(answered_at, now()),
         answer_source = coalesce(answer_source, 'web')
       WHERE position_id = $1 AND status IN ('open', 'sell_queued')`,
      [positionId],
    );
    await saveSnapshot(client, open.account_id, day, day);
    return toPosition(await requirePosition(client, positionId));
  });
}

/**
 * Chooses the strategy of an open, undecided position. The same choice again changes nothing. A day trade runs on
 * the day of `now`, whenever the position was bought, and is refused when no price check is left that day (#144).
 * @public Called by the day trade job (#309) and the chatbot (#312) as well as the route.
 */
export async function chooseStrategy(
  pool: Pool,
  positionId: number,
  strategy: 'day_trade' | 'long_hold',
  source: 'web' | 'kakao' | 'auto',
  now: Date,
) {
  const allowed = strategy !== 'day_trade' || (await dayTradeCheckLeft(pool, now));
  const updated = await pool.query(
    `UPDATE mock_positions SET strategy = $2, strategy_chosen_at = $4, strategy_source = $3
     WHERE id = $1 AND closed_at IS NULL AND strategy = 'undecided' AND $5::boolean`,
    [positionId, strategy, source, now, allowed],
  );
  const position = await positionById(pool, positionId);
  if (!position) throw new HttpError(404, 'Position not found');
  if (!updated.rowCount) {
    if (position.closed_at !== null) throw new HttpError(409, 'This position is already sold');
    if (position.strategy === 'undecided') throw new HttpError(409, noDayTradeCheckLeft);
    if (position.strategy !== strategy) {
      throw new HttpError(409, 'The strategy of this position was already chosen');
    }
  }
  return position;
}
