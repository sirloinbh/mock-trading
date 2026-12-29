import type { Pool } from 'pg';

import { heldPriceSql } from '../mock/pricing.js';
import { requireRow } from '../rows.js';
import type { LivePrice } from './daily-summary.js';
import type { Notifier } from './notifier.js';

// #313 Tells KakaoTalk about the keep-or-sell questions a morning tick just opened (mock/long-hold.ts `onOpened`).
// The questions are already saved when this runs, and nothing here throws: a message that cannot be built or sent is
// logged, and the question stays open for the web screen and the chatbot. Only Korean stocks: the all-in buy (#307)
// refuses the rest, and a dollar price must not be read as won.

type Row = {
  symbol: string;
  name: string | null;
  quantity: string;
  buy_price: string;
  close: string | null;
};

/**
 * One `long-hold-question` message per position. The price is the live price when it answers, else the price the
 * holding is valued at (`heldPriceSql`, #186), else the buy price; the return is that price against the money spent on the buy, in SQL numeric.
 */
export async function notifyLongHoldQuestions(
  pool: Pool,
  notifier: Notifier,
  positionIds: number[],
  livePrice: LivePrice | undefined,
  log: (line: Record<string, unknown>) => void,
) {
  for (const positionId of positionIds) {
    try {
      const { rows } = await pool.query<Row>(
        `SELECT s.symbol, s.name, p.quantity::text AS quantity, b.price::text AS buy_price,
                held.close::text AS close
         FROM mock_positions p
         JOIN securities s ON s.id = p.security_id
         JOIN mock_orders b ON b.id = p.buy_order_id
         LEFT JOIN LATERAL (${heldPriceSql('p.account_id', 'p.security_id')}) held ON true
         WHERE p.id = $1 AND s.currency = 'KRW'`,
        [positionId],
      );
      const position = rows[0];
      if (!position) {
        log({ level: 'error', event: 'kakao_long_hold_notify_skipped', positionId });
        continue;
      }
      let price = position.close ?? position.buy_price;
      if (livePrice) {
        try {
          const live = await livePrice(position.symbol);
          if (/^\d{1,12}$/.test(live)) price = live;
        } catch (error) {
          log({
            level: 'warn',
            event: 'kakao_long_hold_quote_failed',
            symbol: position.symbol,
            code: (error as { code?: unknown }).code ?? 'unknown',
          });
        }
      }
      const { rows: pct } = await pool.query<{ pct: string }>(
        `SELECT coalesce(round((p.quantity * $2::numeric - b.amount_krw) / nullif(b.amount_krw, 0) * 100, 2), 0)::text AS pct
         FROM mock_positions p JOIN mock_orders b ON b.id = p.buy_order_id WHERE p.id = $1`,
        [positionId, price],
      );
      await notifier.notify({
        type: 'long-hold-question',
        stockName: position.name ?? position.symbol,
        symbol: position.symbol,
        quantity: position.quantity,
        // A Korean price is whole won, so this is only the number to print.
        priceKrw: Number(price.split('.')[0]),
        returnPct: requireRow(pct).pct,
      });
    } catch (error) {
      log({
        level: 'error',
        event: 'kakao_long_hold_notify_failed',
        positionId,
        message: error instanceof Error ? error.message : 'unknown error',
      });
    }
  }
}

/** #159 One `queued-sale-expired` message per position whose queued sale never filled. Like the questions, it never throws. */
export async function notifyExpiredSales(
  pool: Pool,
  notifier: Notifier,
  positionIds: number[],
  log: (line: Record<string, unknown>) => void,
) {
  for (const positionId of positionIds) {
    try {
      const { rows } = await pool.query<{ symbol: string; name: string | null; quantity: string }>(
        `SELECT s.symbol, s.name, p.quantity::text AS quantity
         FROM mock_positions p JOIN securities s ON s.id = p.security_id WHERE p.id = $1`,
        [positionId],
      );
      const position = requireRow(rows);
      await notifier.notify({
        type: 'queued-sale-expired',
        stockName: position.name ?? position.symbol,
        symbol: position.symbol,
        quantity: position.quantity,
      });
    } catch (error) {
      log({
        level: 'error',
        event: 'kakao_expired_sale_notify_failed',
        positionId,
        message: error instanceof Error ? error.message : 'unknown error',
      });
    }
  }
}
