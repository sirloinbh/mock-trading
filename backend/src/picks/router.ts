import { type RequestHandler, Router } from 'express';
import type { Pool } from 'pg';
import { z } from 'zod/v4';

import { isBusinessDay } from '../prices/krx-calendar.js';
import { HttpError } from '../standard/http.js';
import { hasOpenPosition } from './buy.js';
import { type PickDeps, runDailyPick } from './run.js';
import { pickOfDay, pickView, runOfDay, type RunStatus } from './store.js';

export const dateQuery = z.object({
  date: z.iso.date({ error: 'Enter the date as YYYY-MM-DD' }).optional(),
});

type Options = {
  deps?: PickDeps | undefined;
  today: () => string;
  now: () => Date;
  /** Who may run the pick (#140): the run buys for the owner and takes the day's pick. */
  runGuard: RequestHandler;
};

/**
 * How the day's pick run stands, for the card (#155). Before the 08:00 job, and on days it does not run at all, today's
 * answer is worked out: a closed market and an open position both mean there will be no pick. Null: nothing to say yet.
 */
async function runView(
  pool: Pool,
  day: string,
  today: string,
): Promise<{ status: RunStatus; reason: string | null } | null> {
  const saved = await runOfDay(pool, day);
  if (saved || day !== today) return saved;
  if (!(await isBusinessDay(pool, day))) return { status: 'market_closed', reason: null };
  if (await hasOpenPosition(pool)) return { status: 'skipped_open_position', reason: null };
  return null;
}

export function picksRouter(pool: Pool, { deps, today, now, runGuard }: Options) {
  const router = Router();

  router.get('/', async (req, res) => {
    const { date } = dateQuery.parse(req.query);
    const day = date ?? today();
    const row = await pickOfDay(pool, day);
    // A stored pick without a saved run (made before #155) must not read as a skipped day.
    const run = row ? await runOfDay(pool, day) : await runView(pool, day, today());
    res.json({ date: day, pick: row ? pickView(row) : null, run });
  });

  router.post('/run', runGuard, async (_req, res) => {
    if (!deps) throw new HttpError(503, 'No Claude client is configured');
    res.json(await runDailyPick(pool, deps, now()));
  });

  return router;
}
