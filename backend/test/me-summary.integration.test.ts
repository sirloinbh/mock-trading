import assert from 'node:assert/strict';
import { test } from 'node:test';

import type express from 'express';
import { Client, Pool } from 'pg';

import { resetDatabase, withApi } from './helpers.js';
import { testDatabase } from './test-database.js';

const url = await testDatabase();

// The sign-in stand-in: the test names the user in a header, and no header is no session.
const asHeader: express.RequestHandler = (req, res, next) => {
  const id = req.headers['x-test-user'];
  if (typeof id !== 'string') {
    res.status(401).json({ error: 'Sign in required' });
    return;
  }
  (req as { user?: unknown }).user = { id };
  next();
};
const as = (id: string) => ({ 'x-test-user': id });

// #1600: the account center's summary counts only the caller's rows, with the database role that row-level security
// applies to. Needs a test DB where this role may create roles.
test(
  'each user’s summary counts only their own rows, and the service route needs the token',
  { skip: !url },
  async (t) => {
    const owner = new Pool({ connectionString: url });
    const role = `ms_${process.pid}`;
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

    const count = (data: Record<string, unknown>, table: string) =>
      (data['tables'] as { table: string; count: number }[]).find((row) => row.table === table)
        ?.count;
    await withApi(
      rolePool,
      async (call) => {
        assert.equal((await call('/api/me/summary')).status, 401, 'no session, no summary');
        const created = await call('/api/mock/accounts', {
          method: 'POST',
          headers: as('user-a'),
          body: { initialCashKrw: 20_000_000 },
        });
        assert.equal(created.status, 201);

        const a = await call('/api/me/summary', { headers: as('user-a') });
        assert.equal(a.status, 200);
        assert.equal(a.data['app'], 'mock-trading');
        assert.equal(count(a.data, 'mock_accounts'), 1);
        const b = await call('/api/me/summary', { headers: as('user-b') });
        assert.equal(b.status, 200);
        assert.equal(count(b.data, 'mock_accounts'), 0, 'user B counts none of user A’s rows');
        assert.equal(JSON.stringify(a.data).includes('20000000'), false, 'no row content');

        assert.equal((await call('/internal/users/user-a/summary')).status, 401);
        const wrong = await call('/internal/users/user-a/summary', {
          headers: { authorization: 'Bearer wrong' },
        });
        assert.equal(wrong.status, 401);
        const service = await call('/internal/users/user-a/summary', {
          headers: { authorization: 'Bearer service-secret' },
        });
        assert.equal(service.status, 200);
        assert.equal(count(service.data, 'mock_accounts'), 1);
        const other = await call('/internal/users/user-b/summary', {
          headers: { authorization: 'Bearer service-secret' },
        });
        assert.equal(count(other.data, 'mock_accounts'), 0);
      },
      { auth: asHeader, meSummaryToken: 'service-secret' },
    );
  },
);
