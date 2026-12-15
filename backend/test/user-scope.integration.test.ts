import assert from 'node:assert/strict';
import { test } from 'node:test';

import type express from 'express';
import { Client, Pool } from 'pg';

import { dbIsolated } from '../src/user-scope.js';
import { resetDatabase, withApi } from './helpers.js';
import { testDatabase } from './test-database.js';

// #26, project-standards#1321: with the database role that row-level security applies to, one user cannot read,
// change or restore into another user's rows. Needs a test DB where this role may create roles.
const url = await testDatabase();

// The sign-in stand-in: the test names the user in a header.
const asHeader: express.RequestHandler = (req, _res, next) => {
  const id = req.headers['x-test-user'];
  (req as { user?: unknown }).user = { id: typeof id === 'string' ? id : 'nobody' };
  next();
};

// A table must either hold a person's data (user_id and a forced policy) or be listed here as shared on purpose.
const sharedTables = new Set([
  'schema_migrations',
  'securities',
  'security_prices',
  'fx_rates',
  'price_fetch_state',
  'price_api_calls',
  'krx_market_days',
  'krx_holidays',
  'krx_holiday_sync',
  'base_rates',
  'news_items',
  'kakao_connection',
  'kakao_login_states',
  'kakao_commands',
]);

test(
  'one user cannot reach another user’s rows, and every table is shared on purpose or scoped',
  { skip: !url },
  async (t) => {
    const owner = new Pool({ connectionString: url });
    const role = `ul_${process.pid}`;
    const admin = new Client({ connectionString: url });
    await admin.connect();
    t.after(async () => {
      await owner.end();
      await admin.query(`DROP OWNED BY ${role}`).catch(() => undefined);
      await admin.query(`DROP ROLE IF EXISTS ${role}`);
      await admin.end();
    });
    await resetDatabase(owner);
    await admin.query(`DROP OWNED BY ${role}`).catch(() => undefined);
    await admin.query(`DROP ROLE IF EXISTS ${role}`);
    await admin.query(`CREATE ROLE ${role} LOGIN PASSWORD 'pw' NOSUPERUSER NOBYPASSRLS`);
    await admin.query(`GRANT USAGE ON SCHEMA public TO ${role}`);
    await admin.query(`GRANT ALL ON ALL TABLES IN SCHEMA public TO ${role}`);
    await admin.query(`GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO ${role}`);
    const roleUrl = new URL(url as string);
    roleUrl.username = role;
    roleUrl.password = 'pw';
    const rolePool = new Pool({ connectionString: roleUrl.toString() });
    t.after(() => rolePool.end());
    assert.equal(
      await dbIsolated(rolePool),
      true,
      'the test role is subject to row-level security',
    );
    assert.equal(await dbIsolated(owner), false, 'the owner role skips it');

    await t.test('user B sees and changes nothing of user A', async () => {
      await withApi(
        rolePool,
        async (call) => {
          const created = await call('/api/mock/accounts', {
            method: 'POST',
            body: { initialCashKrw: 20_000_000 },
            headers: { 'x-test-user': 'user-a' },
          });
          assert.equal(created.status, 201);
          const id = (created.data['account'] as { id: number }).id;

          const seenByB = await call('/api/mock/accounts', {
            headers: { 'x-test-user': 'user-b' },
          });
          assert.deepEqual(
            seenByB.data,
            { account: null, closedAccounts: [] },
            'user B sees no account',
          );

          const orders = await call(`/api/mock/accounts/${id}/orders`, {
            headers: { 'x-test-user': 'user-b' },
          });
          assert.equal(orders.status, 404, 'user B cannot read the orders of user A’s account');

          const ownB = await call('/api/mock/accounts', {
            method: 'POST',
            body: { initialCashKrw: 10_000_000 },
            headers: { 'x-test-user': 'user-b' },
          });
          assert.equal(ownB.status, 201, 'one open account is per user, so B can open its own');

          const seenByA = await call('/api/mock/accounts', {
            headers: { 'x-test-user': 'user-a' },
          });
          assert.equal((seenByA.data['account'] as { id: number }).id, id);

          const exportB = await call('/api/backup', { headers: { 'x-test-user': 'user-b' } });
          const tables = (exportB.data['tables'] ?? {}) as Record<string, unknown[]>;
          assert.equal(tables['mock_accounts']?.length, 1, 'user B’s file holds only B’s account');
        },
        { auth: asHeader },
      );
    });

    await t.test(
      'every table is shared on purpose or has user_id, a forced policy and a policy',
      async () => {
        const { rows } = await owner.query<{
          table: string;
          scoped: boolean;
          forced: boolean;
          policy: boolean;
        }>(
          `SELECT c.relname AS table,
              EXISTS (SELECT 1 FROM pg_attribute a WHERE a.attrelid = c.oid AND a.attname = 'user_id' AND NOT a.attisdropped) AS scoped,
              c.relforcerowsecurity AS forced,
              EXISTS (SELECT 1 FROM pg_policy p WHERE p.polrelid = c.oid) AS policy
         FROM pg_class c WHERE c.relkind = 'r' AND c.relnamespace = 'public'::regnamespace`,
        );
        const problems = rows.flatMap((row) =>
          sharedTables.has(row.table) || (row.scoped && row.forced && row.policy)
            ? []
            : [
                `${row.table}: no user_id, forced row-level security and policy (add it to 007 or to sharedTables)`,
              ],
        );
        assert.deepEqual(problems, []);
      },
    );
  },
);
