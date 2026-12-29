import { createHash } from 'node:crypto';

import type { Pool } from 'pg';

import { seoulClock } from '../mock/long-hold.js';
import { buyAllIn } from '../mock/positions.js';
import { liveQuote } from '../mock/quotes.js';
import type { KisSource } from '../prices/kis.js';
import { requireRow } from '../rows.js';
import type { PickDeps } from './run.js';

// #308 The buy step of the daily pick, on the all-in buy of #307: the open mock account spends all its cash on the
// picked stock at the best ask, and the order is linked to the pick.

/** The regular KRX session in minutes of the day (Asia/Seoul): 09:00 to 15:30. */
export const marketOpenMinute = 9 * 60;
const marketCloseMinute = 15 * 60 + 30;

/**
 * A fixed UUID for one pick's buy, used as the order's request key: calling the buy twice for one pick returns the
 * first position instead of buying twice (#307 keeps the key unique).
 */
export function buyKeyOf(pickId: number) {
  const bytes = createHash('sha256').update(`daily-pick-buy:${pickId}`).digest().subarray(0, 16);
  bytes[6] = (bytes.readUInt8(6) & 0x0f) | 0x80; // version 8, custom
  bytes[8] = (bytes.readUInt8(8) & 0x3f) | 0x80; // RFC 4122 variant
  const hex = bytes.toString('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/** The open mock account (there is one at most). */
async function openAccountId(pool: Pool) {
  const { rows } = await pool.query<{ id: number }>(
    'SELECT id FROM mock_accounts WHERE closed_at IS NULL ORDER BY id DESC LIMIT 1',
  );
  return rows.at(0)?.id;
}

/** Whether an open account holds an open position: the pick is then skipped. */
export async function hasOpenPosition(pool: Pool) {
  const { rowCount } = await pool.query(
    `SELECT 1 FROM mock_positions p JOIN mock_accounts a ON a.id = p.account_id
     WHERE a.closed_at IS NULL AND p.closed_at IS NULL LIMIT 1`,
  );
  return (rowCount ?? 0) > 0;
}

/** `hasOpenPosition` and `buy` of the pick run, against the real tables of #307. */
export function pickBuyDeps(
  pool: Pool,
  kis: KisSource | undefined,
  now: () => Date,
): Pick<PickDeps, 'hasOpenPosition' | 'buy'> {
  return {
    hasOpenPosition: () => hasOpenPosition(pool),
    async buy({ pickId, securityId }) {
      // KIS normally answers with an empty book outside the session, but a leftover book must not fill (#138).
      const { minute } = seoulClock(now());
      if (minute < marketOpenMinute || minute >= marketCloseMinute) {
        throw new Error('The pick is only bought while the market is open (09:00-15:30 KST)');
      }
      const accountId = await openAccountId(pool);
      if (accountId === undefined) throw new Error('There is no open mock trading account');
      const { rows } = await pool.query<{ symbol: string }>(
        'SELECT symbol FROM securities WHERE id = $1',
        [securityId],
      );
      const symbol = rows.at(0)?.symbol;
      if (!symbol) throw new Error('The picked security no longer exists');
      const quote = await liveQuote(kis, symbol);
      const ask = quote.asks[0]?.price;
      if (!ask) throw new Error('There is no ask in the order book right now');
      const { position } = await buyAllIn(pool, kis, () => seoulClock(now()).date, accountId, {
        securityId,
        requestKey: buyKeyOf(pickId),
        expectedAsk: ask,
      });
      const order = await pool.query<{ buy_order_id: number }>(
        'SELECT buy_order_id FROM mock_positions WHERE id = $1',
        [position.id],
      );
      return requireRow(order.rows).buy_order_id;
    },
  };
}
