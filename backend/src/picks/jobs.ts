import type { Pool } from 'pg';

import { seoulClock } from '../mock/long-hold.js';
import { isBusinessDay } from '../prices/krx-calendar.js';
import { serviceDate } from '../standard/http.js';
import type { JobQueue } from '../standard/jobs.js';
import { marketOpenMinute } from './buy.js';
import { buyTodaysPick, makePick, type PickDeps, recordRun } from './run.js';

export const PICK_QUEUE = 'daily-pick';

/** 08:00 Asia/Seoul on weekdays, 30 minutes after the news fetch (#306, #308). */
export const PICK_SCHEDULE = '0 8 * * 1-5';

/**
 * The daily pick as a pg-boss queue (ADR-0018). It only stores the pick; `pickBuyQueue` buys it after the open (#138).
 * Re-running is safe: a day has one pick. "No news yet" and "no valid pick" throw so pg-boss retries them, since the
 * news fetch may still be retrying. On a day the KRX is closed it does nothing, so no Claude call
 * is paid and nothing is bought (#134); the manual run (`POST /api/picks/run`) does not look at the calendar.
 */
export function pickQueue(
  pool: Pool,
  deps: PickDeps | undefined,
  now: () => Date = () => new Date(),
): JobQueue {
  return {
    name: PICK_QUEUE,
    policy: 'singleton',
    schedule: PICK_SCHEDULE,
    handler: async () => {
      if (!deps) return;
      const at = now();
      const day = serviceDate(at);
      if (!(await isBusinessDay(pool, day))) {
        await recordRun(pool, deps.log, day, 'market_closed');
        deps.log({ event: 'pick_run', status: 'skipped_market_closed', day });
        return;
      }
      const result = await makePick(pool, deps, at);
      deps.log({ event: 'pick_run', ...result });
      if (result.status === 'no_news') throw new Error('No news stored yet for the pick');
      if (result.status === 'no_valid_pick') throw new Error(`No valid pick: ${result.problem}`);
    },
  };
}

export const PICK_BUY_QUEUE = 'daily-pick-buy';

/** Every minute from 09:00 to 15:59 Asia/Seoul on weekdays; the handler itself stops at `lastBuyMinute`. */
export const PICK_BUY_SCHEDULE = '* 9-15 * * 1-5';

/** The last try is at 15:20, when continuous trading ends and the day-trade check also runs for the last time. */
const lastBuyMinute = 15 * 60 + 20;

/**
 * Buys the stored pick once the market is open (#138), as a pg-boss queue. Each minute it buys today's pick if that has
 * no order yet. `retryLimit: 0`: the next minute is the retry. A failed try is logged by the run and the job still
 * completes, so a slow open does not fill the dead-letter queue; only the last try of the day fails the job.
 */
export function pickBuyQueue(
  pool: Pool,
  deps: PickDeps | undefined,
  now: () => Date = () => new Date(),
): JobQueue {
  return {
    name: PICK_BUY_QUEUE,
    policy: 'singleton',
    retryLimit: 0,
    schedule: PICK_BUY_SCHEDULE,
    handler: async () => {
      if (!deps) return;
      const at = now();
      const { date, minute } = seoulClock(at);
      if (minute < marketOpenMinute || minute > lastBuyMinute) return;
      if (!(await isBusinessDay(pool, date))) return;
      const result = await buyTodaysPick(pool, deps, at);
      if (result.status === 'bought') deps.log({ event: 'pick_buy', ...result });
      if (result.status === 'failed' && minute === lastBuyMinute) {
        throw new Error(`The pick was not bought today: ${result.buyError}`);
      }
    },
  };
}
