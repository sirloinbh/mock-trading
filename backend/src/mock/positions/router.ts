import { Router } from 'express';
import type { Pool } from 'pg';

import type { KisSource } from '../../prices/kis.js';
import { HttpError, parseId } from '../../standard/http.js';
import { buyBody, previewQuery, strategyBody } from './schema.js';
import {
  buyAllIn,
  chooseStrategy,
  listPositions,
  previewAllIn,
  sellPosition,
  toPosition,
} from './service.js';

/** Routes under `/api/mock/accounts/:accountId/positions`; the account id is read once by `readAccountId` (#28). */
export function mockAccountPositionsRouter(
  pool: Pool,
  today: () => string,
  kis: KisSource | undefined,
) {
  const router = Router({ mergeParams: true });
  const accountOf = (res: { locals: Record<string, unknown> }) => res.locals['accountId'] as number;

  router.get('/', async (_req, res) => {
    res.json(await listPositions(pool, accountOf(res)));
  });

  router.get('/preview', async (req, res) => {
    const query = previewQuery.parse(req.query);
    res.json(await previewAllIn(pool, accountOf(res), Number(query.securityId), kis));
  });

  router.post('/', async (req, res) => {
    const body = buyBody.parse(req.body);
    const result = await buyAllIn(pool, kis, today, accountOf(res), body).catch(
      (error: unknown) => {
        const pg = error as { code?: unknown; constraint?: unknown } | null;
        if (pg?.code === '23505' && pg.constraint === 'mock_orders_request_key_key') {
          throw new HttpError(409, 'A different order was sent with the same order key');
        }
        throw error;
      },
    );
    res.status(result.created ? 201 : 200).json({ position: toPosition(result.position) });
  });

  return router;
}

/** `extend` adds routes of later steps to the same router (#310 adds the next-day answer), without an import cycle. */
export function mockPositionsRouter(
  pool: Pool,
  today: () => string,
  kis: KisSource | undefined,
  now: () => Date,
  extend?: (router: Router) => void,
) {
  const router = Router();

  router.post('/:id/strategy', async (req, res) => {
    const id = parseId(req.params.id, 'position');
    const body = strategyBody.parse(req.body);
    const chosen = await chooseStrategy(pool, id, body.strategy, body.source, now());
    res.json({ position: toPosition(chosen) });
  });

  // #143 The user's own sale of an open position of any strategy, whole and at the best bid.
  router.post('/:id/sell', async (req, res) => {
    const id = parseId(req.params.id, 'position');
    res.json({ position: await sellPosition(pool, kis, today, id, 'manual') });
  });

  extend?.(router);
  return router;
}
