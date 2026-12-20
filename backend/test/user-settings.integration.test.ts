import assert from 'node:assert/strict';
import { test } from 'node:test';

import type express from 'express';
import { Pool } from 'pg';

import { operations } from '../src/openapi.js';
import { resetDatabase, withApi } from './helpers.js';
import { expectResponse } from './standard/response.js';
import { testDatabase } from './test-database.js';

const url = await testDatabase();

// The sign-in stand-in: the test names the user in a header.
const asHeader: express.RequestHandler = (req, _res, next) => {
  const id = req.headers['x-test-user'];
  (req as { user?: unknown }).user = { id: typeof id === 'string' ? id : 'nobody' };
  next();
};
const as = (id: string) => ({ 'x-test-user': id });

// #104, project-standards#1327. Needs a test DB; skipped without it.
test(
  'per-user settings: defaults first, each user keeps their own, a bad value is refused',
  { skip: !url },
  async (t) => {
    const pool = new Pool({ connectionString: url as string });
    t.after(() => pool.end());
    await resetDatabase(pool);
    await withApi(
      pool,
      async (call) => {
        const first = await call('/api/settings', { headers: as('user-a') });
        expectResponse(operations, 'GET /api/settings', first);
        assert.equal(first.status, 200);
        assert.deepEqual(first.data, {
          settings: { timeZone: 'Asia/Seoul', weightUnit: 'kg', currency: 'KRW' },
          saved: false,
        });

        const body = { timeZone: 'America/New_York', weightUnit: 'lb', currency: 'USD' };
        const saved = await call('/api/settings', {
          method: 'PUT',
          headers: as('user-a'),
          body,
        });
        expectResponse(operations, 'PUT /api/settings', saved);
        assert.deepEqual(saved.data, { settings: body, saved: true });

        const again = await call('/api/settings', { headers: as('user-a') });
        assert.deepEqual(again.data, { settings: body, saved: true });
        const other = await call('/api/settings', { headers: as('user-b') });
        assert.equal(other.data['saved'], false, 'user B has saved nothing');

        const bad = await call('/api/settings', {
          method: 'PUT',
          headers: as('user-b'),
          body: { ...body, timeZone: 'Mars/Base' },
        });
        assert.equal(bad.status, 400);
      },
      { auth: asHeader, access: { ownerUserId: 'owner', isolated: true } },
    );
  },
);
