import assert from 'node:assert/strict';
import { test } from 'node:test';

import { Pool } from 'pg';

import { resetDatabase, withApi } from './helpers.js';
import { testDatabase } from './test-database.js';

// #184 This file's own copy of the test DB (undefined without TEST_DATABASE_URL: the DB tests are skipped).
const url = await testDatabase();

type Account = {
  id: number;
  initialCashKrw: number;
  cashKrw: number;
  createdAt: string;
  closedAt: string | null;
};
type State = { account: Account | null; closedAccounts: Account[] };

// Requires a dedicated test DB with database/migrations applied. Skipped (not passed) without it.
test('mock trading accounts against the real database', { skip: !url }, async (t) => {
  const pool = new Pool({ connectionString: url });
  t.after(() => pool.end());

  const reset = () => resetDatabase(pool);

  await t.test('an account starts with ₩10,000,000 unless another amount is given', async () => {
    await reset();
    await withApi(pool, async (call) => {
      const empty = await call('/api/mock/accounts');
      assert.deepEqual(empty.data, { account: null, closedAccounts: [] });

      const created = await call('/api/mock/accounts', { method: 'POST', body: {} });
      assert.equal(created.status, 201);
      const account = created.data['account'] as Account;
      assert.deepEqual(
        {
          initialCashKrw: account.initialCashKrw,
          cashKrw: account.cashKrw,
          closedAt: account.closedAt,
        },
        { initialCashKrw: 10_000_000, cashKrw: 10_000_000, closedAt: null },
      );
      assert.ok(!Number.isNaN(Date.parse(account.createdAt)));

      const second = await call('/api/mock/accounts', {
        method: 'POST',
        body: { initialCashKrw: 50_000_000 },
      });
      assert.equal(second.status, 409);
      assert.deepEqual(second.data, { error: 'A mock trading account already exists' });

      const state = (await call('/api/mock/accounts')).data as State;
      assert.equal(state.account?.id, account.id);
    });

    await reset();
    await withApi(pool, async (call) => {
      const created = await call('/api/mock/accounts', {
        method: 'POST',
        body: { initialCashKrw: 10_000_000_000 },
      });
      assert.equal((created.data['account'] as Account).cashKrw, 10_000_000_000);
    });
  });

  await t.test('reset keeps the old account as closed and opens a new one', async () => {
    await reset();
    await withApi(pool, async (call) => {
      const first = (await call('/api/mock/accounts', { method: 'POST', body: {} })).data[
        'account'
      ] as Account;
      // Pretend some virtual money was spent, so the kept record differs from a fresh account.
      await pool.query('UPDATE mock_accounts SET cash_krw = 4000000 WHERE id = $1', [first.id]);

      const reset = await call(`/api/mock/accounts/${first.id}/reset`, {
        method: 'POST',
        body: { initialCashKrw: 30_000_000 },
      });
      assert.equal(reset.status, 200);
      const second = reset.data['account'] as Account;
      assert.notEqual(second.id, first.id);
      assert.deepEqual(
        {
          initialCashKrw: second.initialCashKrw,
          cashKrw: second.cashKrw,
          closedAt: second.closedAt,
        },
        { initialCashKrw: 30_000_000, cashKrw: 30_000_000, closedAt: null },
      );

      const state = (await call('/api/mock/accounts')).data as State;
      assert.equal(state.account?.id, second.id);
      assert.equal(state.closedAccounts.length, 1);
      const kept = state.closedAccounts[0];
      assert.deepEqual(
        { id: kept!.id, initialCashKrw: kept!.initialCashKrw, cashKrw: kept!.cashKrw },
        { id: first.id, initialCashKrw: 10_000_000, cashKrw: 4_000_000 },
      );
      assert.ok(
        kept!.closedAt !== null && Date.parse(kept!.closedAt) >= Date.parse(kept!.createdAt),
      );

      // Resetting the already closed account again (a second click, a stale tab) changes nothing.
      const again = await call(`/api/mock/accounts/${first.id}/reset`, {
        method: 'POST',
        body: {},
      });
      assert.equal(again.status, 409);
      assert.deepEqual(again.data, {
        error: 'This account was already reset. Refresh the page and try again',
      });
      const missing = await call('/api/mock/accounts/999999/reset', { method: 'POST', body: {} });
      assert.equal(missing.status, 404);
      assert.deepEqual(missing.data, { error: 'Mock trading account not found' });

      const after = (await call('/api/mock/accounts')).data as State;
      assert.equal(after.account?.id, second.id);
      assert.equal(after.closedAccounts.length, 1);
    });
  });

  await t.test(
    'reset is refused while a position is open, and works after it is sold (#114)',
    async () => {
      await reset();
      await withApi(pool, async (call) => {
        const first = (await call('/api/mock/accounts', { method: 'POST', body: {} })).data[
          'account'
        ] as Account;
        const security = await pool.query<{ id: string }>(
          `INSERT INTO securities (market, symbol, name, kind, currency, active)
         VALUES ('KOSPI', '005930', '삼성전자', 'stock', 'KRW', true) RETURNING id`,
        );
        const order = await pool.query<{ id: string }>(
          `INSERT INTO mock_orders (account_id, security_id, request_key, side, quantity, price, currency,
           price_date, amount_krw, fee_krw, cash_after_krw, fill_source)
         VALUES ($1, $2, gen_random_uuid(), 'buy', 1, 70100, 'KRW', '2026-11-24', 70100, 11, 1, 'book') RETURNING id`,
          [first.id, security.rows[0]!.id],
        );
        const position = await pool.query<{ id: string }>(
          `INSERT INTO mock_positions (account_id, security_id, buy_order_id, quantity)
         VALUES ($1, $2, $3, 1) RETURNING id`,
          [first.id, security.rows[0]!.id, order.rows[0]!.id],
        );

        const refused = await call(`/api/mock/accounts/${first.id}/reset`, {
          method: 'POST',
          body: {},
        });
        assert.equal(refused.status, 409);
        assert.deepEqual(refused.data, {
          error: 'Sell the open position before resetting this account',
        });
        const state = (await call('/api/mock/accounts')).data as State;
        assert.equal(state.account?.id, first.id, 'the account stays open');
        assert.equal(state.closedAccounts.length, 0);

        // Closing the position (as a sale does) lets the reset through.
        const sale = await pool.query<{ id: string }>(
          `INSERT INTO mock_orders (account_id, security_id, request_key, side, quantity, price, currency,
           price_date, amount_krw, fee_krw, cash_after_krw, fill_source)
         VALUES ($1, $2, gen_random_uuid(), 'sell', 1, 70000, 'KRW', '2026-11-24', 70000, 11, 1, 'book') RETURNING id`,
          [first.id, security.rows[0]!.id],
        );
        await pool.query(
          `UPDATE mock_positions SET sell_order_id = $2, closed_at = now(), exit_reason = 'manual',
           net_gain_krw = 0, net_gain_pct = 0 WHERE id = $1`,
          [position.rows[0]!.id, sale.rows[0]!.id],
        );
        const ok = await call(`/api/mock/accounts/${first.id}/reset`, { method: 'POST', body: {} });
        assert.equal(ok.status, 200);
      });
    },
  );

  await t.test('reset keeps the account fee rate (#196)', async () => {
    await reset();
    await withApi(pool, async (call) => {
      const first = (await call('/api/mock/accounts', { method: 'POST', body: {} })).data[
        'account'
      ] as Account;
      await pool.query('UPDATE mock_accounts SET fee_rate = 0.00015 WHERE id = $1', [first.id]);

      const reset = await call(`/api/mock/accounts/${first.id}/reset`, {
        method: 'POST',
        body: {},
      });
      assert.equal(reset.status, 200);
      const second = reset.data['account'] as Account;
      const rates = await pool.query<{ id: string; fee_rate: string }>(
        'SELECT id, fee_rate FROM mock_accounts ORDER BY id',
      );
      assert.deepEqual(
        rates.rows.map((row) => [Number(row.id), row.fee_rate]),
        [
          [first.id, '0.000150'],
          [second.id, '0.000150'],
        ],
      );
    });
  });

  await t.test('two resets of the same account at once open only one new account', async () => {
    await reset();
    await withApi(pool, async (call) => {
      const first = (await call('/api/mock/accounts', { method: 'POST', body: {} })).data[
        'account'
      ] as Account;
      const results = await Promise.all(
        [1, 2].map(() =>
          call(`/api/mock/accounts/${first.id}/reset`, { method: 'POST', body: {} }),
        ),
      );
      assert.deepEqual(results.map((result) => result.status).sort(), [200, 409]);
      const { rows } = await pool.query<{ open: number; total: number }>(
        'SELECT count(*) FILTER (WHERE closed_at IS NULL)::int AS open, count(*)::int AS total FROM mock_accounts',
      );
      assert.deepEqual(rows[0], { open: 1, total: 2 });
    });
  });

  await t.test('a failed reset rolls back and leaves the open account as it was', async () => {
    await reset();
    const first = (
      await pool.query<{ id: string }>(
        'INSERT INTO mock_accounts (initial_cash_krw, cash_krw) VALUES (10000000, 10000000) RETURNING id',
      )
    ).rows[0]!.id;
    // Make the INSERT of the new account fail after the UPDATE has closed the old one. A trigger error is
    // not a constraint code, so the managed error handler answers 500 (a CHECK violation would be a 400).
    await pool.query(
      `CREATE OR REPLACE FUNCTION test_block_new() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'blocked by the test'; END $$`,
    );
    await pool.query(
      'CREATE TRIGGER test_block_new BEFORE INSERT ON mock_accounts FOR EACH ROW WHEN (NEW.initial_cash_krw = 20000000) EXECUTE FUNCTION test_block_new()',
    );
    await withApi(pool, async (call) => {
      const failed = await call(`/api/mock/accounts/${first}/reset`, {
        method: 'POST',
        body: { initialCashKrw: 20_000_000 },
      });
      assert.equal(failed.status, 500);
      const state = (await call('/api/mock/accounts')).data as State;
      assert.equal(state.account?.id, Number(first));
      assert.deepEqual(state.closedAccounts, []);
    });
  });

  await t.test('the DB itself allows one open account and the agreed amounts only', async () => {
    await reset();
    const insert = (initial: number, cash = initial) =>
      pool.query('INSERT INTO mock_accounts (initial_cash_krw, cash_krw) VALUES ($1, $2)', [
        initial,
        cash,
      ]);
    await insert(10_000_000);
    await assert.rejects(insert(10_000_000), { code: '23505' });
    await pool.query('UPDATE mock_accounts SET closed_at = now()');
    await assert.rejects(insert(9_999), { code: '23514' });
    await assert.rejects(insert(10_000_000, -1), { code: '23514' });
    await insert(10_000);
  });

  await t.test('the list shows the open account and the 20 most recently closed', async () => {
    await reset();
    await pool.query(
      `INSERT INTO mock_accounts (initial_cash_krw, cash_krw, created_at, closed_at)
       SELECT 10000 * n, 10000 * n, now() - interval '1 day' * (30 - n), now() - interval '1 day' * (29 - n)
       FROM generate_series(1, 25) AS n`,
    );
    await pool.query(
      'INSERT INTO mock_accounts (initial_cash_krw, cash_krw) VALUES (10000000, 10000000)',
    );
    await withApi(pool, async (call) => {
      const state = (await call('/api/mock/accounts')).data as State;
      assert.equal(state.account?.initialCashKrw, 10_000_000);
      assert.deepEqual(
        state.closedAccounts.map((account) => account.initialCashKrw / 10_000),
        Array.from({ length: 20 }, (_, i) => 25 - i),
      );
    });
  });
});
