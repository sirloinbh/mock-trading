import type { Pool } from 'pg';

import { isBusinessDay } from '../prices/krx-calendar.js';
import { serviceDate } from '../standard/http.js';

// #309 When day trades are checked: every minute from 09:00 to 15:20 KST on a KRX trading day (day-trade.ts).
export const openMinute = 9 * 60;
export const closeMinute = 15 * 60 + 20;

/** Minutes since midnight in Asia/Seoul. */
export function seoulMinute(now: Date) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Seoul',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now);
  const part = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  return part('hour') * 60 + part('minute');
}

/**
 * #144 Whether a day trade chosen at `now` is still checked that day. The last check starts as 15:20 begins, so a
 * choice made during that minute may already be too late and counts as such.
 */
export async function dayTradeCheckLeft(pool: Pool, now: Date) {
  return seoulMinute(now) < closeMinute && (await isBusinessDay(pool, serviceDate(now)));
}

/** Said to the user when no check is left, on the web and in the chatbot. */
export const noDayTradeCheckLeft =
  'Day trade cannot start now: prices are checked only on trading days, until 15:20. Choose it before 15:20 on a trading day, or choose long hold';
