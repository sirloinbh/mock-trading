import { Router } from 'express';
import type { Pool } from 'pg';
import { z } from 'zod/v4';

import { startingAmount, startingAmountMessages } from '../contract.js';
import { inTransaction } from '../db.js';
import { won } from '../money.js';
import { requireRow } from '../rows.js';
import { HttpError, parseId } from '../standard/http.js';

// #50 Mock trading account: virtual won kept apart from the ledger and the portfolio.
// One open account at a time. Resetting closes it and opens a new one in one transaction; closed accounts
// are kept (2026-11-03 decision). Orders, holdings and returns come with #52-#54.

const defaultInitialCashKrw = 10_000_000;
const shownClosedAccounts = 20;
// #307 A new account pays 0.015% commission on each side (the v2 rate). Existing accounts keep their own rate.
const newAccountFeeRate = '0.00015';

export const accountBody = z.object(
  {
    initialCashKrw: z
      .number({ error: startingAmountMessages.number })
      .int(startingAmountMessages.whole)
      .min(startingAmount.min, startingAmountMessages.min)
      .max(startingAmount.max, startingAmountMessages.max)
      .default(defaultInitialCashKrw),
  },
  { error: 'The request body must be a JSON object' },
);

type Row = {
  id: number;
  initial_cash_krw: string;
  cash_krw: string;
  created_at: Date;
  closed_at: Date | null;
};

const columns = 'id, initial_cash_krw, cash_krw, created_at, closed_at';

const toAccount = (row: Row) => ({
  id: row.id,
  // Both are bigint within the CHECK ranges of 005, so they are exact as JSON numbers.
  initialCashKrw: won(row.initial_cash_krw),
  cashKrw: won(row.cash_krw),
  createdAt: row.created_at.toISOString(),
  closedAt: row.closed_at === null ? null : row.closed_at.toISOString(),
});

const isUniqueViolation = (error: unknown) =>
  typeof error === 'object' && error !== null && (error as { code?: unknown }).code === '23505';

export function mockAccountsRouter(pool: Pool) {
  const router = Router();

  router.get('/', async (_req, res) => {
    // One statement, so the open account and the closed ones come from the same snapshot even while a
    // reset commits in between.
    const { rows } = await pool.query<Row>(
      `SELECT ${columns} FROM mock_accounts
       WHERE closed_at IS NULL
          OR id IN (SELECT id FROM mock_accounts WHERE closed_at IS NOT NULL
                    ORDER BY closed_at DESC, id DESC LIMIT ${shownClosedAccounts})
       ORDER BY closed_at DESC NULLS FIRST, id DESC`,
    );
    const open = rows.find((row) => row.closed_at === null);
    res.json({
      account: open ? toAccount(open) : null,
      closedAccounts: rows.filter((row) => row.closed_at !== null).map(toAccount),
    });
  });

  router.post('/', async (req, res) => {
    const body = accountBody.parse(req.body);
    try {
      const { rows } = await pool.query<Row>(
        `INSERT INTO mock_accounts (initial_cash_krw, cash_krw, fee_rate) VALUES ($1, $1, ${newAccountFeeRate})
         RETURNING ${columns}`,
        [body.initialCashKrw],
      );
      res.status(201).json({ account: toAccount(requireRow(rows)) });
    } catch (error) {
      if (isUniqueViolation(error))
        throw new HttpError(409, 'A mock trading account already exists');
      throw error;
    }
  });

  // The id names the account the screen showed, so a second click or a stale tab cannot close the new one.
  router.post('/:id/reset', async (req, res) => {
    const id = parseId(req.params.id, 'mock account');
    const body = accountBody.parse(req.body);
    const account = await inTransaction(pool, async (client) => {
      // #114 A position of a reset account could never be sold (`openAccount` refuses it), so its jobs would
      // fail every minute or ask every morning with no end. The account row lock orders this with a buy or sale.
      const locked = await client.query(
        'SELECT 1 FROM mock_accounts WHERE id = $1 AND closed_at IS NULL FOR UPDATE',
        [id],
      );
      if (locked.rowCount) {
        const open = await client.query(
          'SELECT 1 FROM mock_positions WHERE account_id = $1 AND closed_at IS NULL LIMIT 1',
          [id],
        );
        if (open.rowCount) {
          throw new HttpError(409, 'Sell the open position before resetting this account');
        }
      }
      const closed = await client.query(
        'UPDATE mock_accounts SET closed_at = now() WHERE id = $1 AND closed_at IS NULL RETURNING id',
        [id],
      );
      if (!closed.rowCount) {
        const exists = await client.query('SELECT 1 FROM mock_accounts WHERE id = $1', [id]);
        throw exists.rowCount
          ? new HttpError(409, 'This account was already reset. Refresh the page and try again')
          : new HttpError(404, 'Mock trading account not found');
      }
      // The new account keeps the closed one's fee rate (#196): the rate is a setting, not part of the money reset.
      const { rows } = await client.query<Row>(
        `INSERT INTO mock_accounts (initial_cash_krw, cash_krw, fee_rate)
         SELECT $1, $1, fee_rate FROM mock_accounts WHERE id = $2 RETURNING ${columns}`,
        [body.initialCashKrw, id],
      );
      return requireRow(rows);
    });
    res.json({ account: toAccount(account) });
  });

  return router;
}
