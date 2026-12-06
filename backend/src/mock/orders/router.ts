import { Router } from 'express';
import type { Pool } from 'pg';

import { parseId } from '../../standard/http.js';
import { historyQuery, journalQuery, noteBody, orderBody, previewQuery } from './schema.js';
import { listJournal, listOrders, placeOrder, previewOrder, saveNotes } from './service.js';

/** Routes under `/api/mock/accounts/:accountId/orders`; the account id is read once by `readAccountId` (#28). */
export function mockOrdersRouter(pool: Pool, today: () => string) {
  const router = Router({ mergeParams: true });
  const accountOf = (res: { locals: Record<string, unknown> }) => res.locals['accountId'] as number;

  router.get('/', async (req, res) => {
    res.json(await listOrders(pool, accountOf(res), historyQuery.parse(req.query)));
  });

  router.get('/journal', async (req, res) => {
    res.json(await listJournal(pool, accountOf(res), journalQuery.parse(req.query)));
  });

  router.patch('/:id/notes', async (req, res) => {
    const id = parseId(req.params.id, 'order');
    res.json(await saveNotes(pool, accountOf(res), id, noteBody.parse(req.body)));
  });

  router.get('/preview', async (req, res) => {
    res.json(await previewOrder(pool, accountOf(res), previewQuery.parse(req.query), today()));
  });

  router.post('/', async (req, res) => {
    const body = orderBody.parse(req.body);
    // One service date for the whole order, so an order at KST midnight never mixes two days (#196).
    const result = await placeOrder(pool, accountOf(res), body, today());
    res.status(result.created ? 201 : 200).json({ order: result.order, cashKrw: result.cashKrw });
  });

  return router;
}
