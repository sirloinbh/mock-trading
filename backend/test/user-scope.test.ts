import assert from 'node:assert/strict';
import { test } from 'node:test';

import type express from 'express';
import type { Pool } from 'pg';

import {
  accessFromEnv,
  currentUserId,
  LOCAL_USER_ID,
  scopedPool,
  toolsAsCaller,
  userScope,
} from '../src/user-scope.js';
import { withApi } from './helpers.js';

type Call = { text: string; values?: unknown[] };

// A pool that records what runs on it and which connections are still checked out.
function fakePool(options: { failReset?: boolean } = {}) {
  const calls: Call[] = [];
  const state = { open: 0, destroyed: 0 };
  const pool = {
    async connect() {
      state.open++;
      return {
        async query(text: string, values?: unknown[]) {
          calls.push(values ? { text, values } : { text });
          if (options.failReset && text.startsWith('RESET')) throw new Error('connection lost');
          return { rows: [] };
        },
        release(destroy?: boolean) {
          state.open--;
          if (destroy) state.destroyed++;
        },
      };
    },
    async query(text: string) {
      calls.push({ text });
      return { rows: [] };
    },
    marker: 'kept',
  };
  return { pool: pool as unknown as Pool, calls, state };
}

const runAs = (authEnabled: boolean, req: object, run: () => Promise<unknown>) =>
  new Promise<{ status: number | undefined; result: unknown }>((resolve, reject) => {
    let status: number | undefined;
    const res = {
      status(code: number) {
        status = code;
        return res;
      },
      json() {
        resolve({ status, result: undefined });
      },
    };
    userScope(authEnabled)(req as never, res as never, () => {
      run().then((result) => resolve({ status, result }), reject);
    });
  });

test('a request runs its queries as the signed-in user and the user is reset on release', async () => {
  const { pool, calls, state } = fakePool();
  const scoped = scopedPool(pool);
  await runAs(true, { path: '/x', user: { id: 'user-a' } }, async () => {
    assert.equal(currentUserId(), 'user-a');
    await scoped.query('SELECT 1');
  });
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(
    calls.map((c) => c.text),
    ['SELECT set_config($1, $2, false)', 'SELECT 1', 'RESET app.user_id'],
  );
  assert.deepEqual(calls[0]?.values, ['app.user_id', 'user-a']);
  assert.equal(state.open, 0);
  assert.equal(state.destroyed, 0);
});

test('a connection that cannot be reset is destroyed, not pooled', async () => {
  const { pool, state } = fakePool({ failReset: true });
  await runAs(true, { path: '/x', user: { id: 'user-a' } }, async () => {
    const client = await scopedPool(pool).connect();
    client.release();
  });
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(state.destroyed, 1);
  assert.equal(state.open, 0);
});

test('outside a request the plain pool is used and nothing is set', async () => {
  const { pool, calls } = fakePool();
  await scopedPool(pool).query('SELECT 1');
  assert.deepEqual(
    calls.map((c) => c.text),
    ['SELECT 1'],
  );
  assert.equal((scopedPool(pool) as unknown as { marker: string }).marker, 'kept');
});

test('with the sign-in on, a request with no user is refused; the health check is not', async () => {
  const refused = await runAs(true, { path: '/notes' }, async () => 'ran');
  assert.equal(refused.status, 401);
  const health = await runAs(true, { path: '/health' }, async () => currentUserId());
  assert.equal(health.result, undefined);
});

test('with the sign-in off (local run), every request is the local user', async () => {
  const local = await runAs(false, { path: '/x' }, async () => currentUserId());
  assert.equal(local.result, LOCAL_USER_ID);
});

test('a pool without connect (a test double) is returned as it is', () => {
  const double = { query: async () => ({ rows: [] }) } as unknown as Pool;
  assert.equal(scopedPool(double), double);
});

test('a fixed user runs every query as that user, in or out of a request (the jobs and the Kakao skill, #26)', async () => {
  const { pool, calls, state } = fakePool();
  const owner = scopedPool(pool, 'owner-1');
  await owner.query('SELECT 1');
  const client = await owner.connect();
  await client.query('SELECT 2');
  client.release();
  await new Promise((resolve) => setImmediate(resolve));
  const sets = calls.filter((c) => c.text.startsWith('SELECT set_config'));
  assert.equal(sets.length, 2);
  assert.ok(sets.every((c) => c.values?.[1] === 'owner-1'));
  assert.equal(state.open, 0);
});

test('while the database role skips row-level security only the owner is let in (#26)', async () => {
  const rule = { ownerUserId: 'owner', isolated: false };
  const other = await runAsAccess(rule, { path: '/mock/accounts', user: { id: 'user-b' } });
  assert.equal(other.status, 403);
  const owner = await runAsAccess(rule, { path: '/mock/accounts', user: { id: 'owner' } });
  assert.equal(owner.status, undefined);
  const isolated = { ownerUserId: 'owner', isolated: true };
  assert.equal(
    (await runAsAccess(isolated, { path: '/mock/accounts', user: { id: 'user-b' } })).status,
    undefined,
  );
});

// #140: the guard sits on the routes themselves, so any spelling Express routes there is checked.
test('the KakaoTalk routes, the pick run and the restore are the owner’s alone, in any letter case', async () => {
  const queries: string[] = [];
  const pool = {
    query: async (text: string) => {
      queries.push(text);
      return { rows: [], rowCount: 0 };
    },
  } as unknown as Pool;
  const asHeader: express.RequestHandler = (req, _res, next) => {
    (req as { user?: unknown }).user = { id: String(req.headers['x-test-user']) };
    next();
  };
  await withApi(
    pool,
    async (call) => {
      for (const [path, method] of [
        ['/api/kakao/connection', 'GET'],
        ['/api/KAKAO/connection', 'DELETE'],
        ['/api/picks/run', 'POST'],
        ['/api/Picks/RUN/', 'POST'],
        ['/api/backup/restore', 'POST'],
        ['/api/Backup/RESTORE/', 'POST'],
      ] as const) {
        const other = await call(path, { method, headers: { 'x-test-user': 'user-b' } });
        assert.equal(other.status, 403, `${method} ${path}`);
      }
      assert.deepEqual(queries, [], 'a refused request reads and writes nothing');
      for (const [path, method, expected] of [
        ['/api/KAKAO/connection', 'GET', 404],
        ['/api/picks/run', 'POST', 503],
      ] as const) {
        const owner = await call(path, { method, headers: { 'x-test-user': 'owner' } });
        assert.equal(owner.status, expected, `${method} ${path}`);
      }
    },
    { auth: asHeader, access: { ownerUserId: 'owner', isolated: true } },
  );
});

test('the server refuses to start without an owner when the role skips row-level security (#26)', async () => {
  const pool = (isolated: boolean) =>
    ({ query: async () => ({ rows: [{ isolated }] }) }) as unknown as Pool;
  await assert.rejects(accessFromEnv(pool(false), {}), /OWNER_USER_ID is required/);
  assert.deepEqual(await accessFromEnv(pool(false), { OWNER_USER_ID: 'o' }), {
    ownerUserId: 'o',
    isolated: false,
  });
  assert.deepEqual(await accessFromEnv(pool(true), {}), { ownerUserId: undefined, isolated: true });
});

function runAsAccess(access: { ownerUserId: string; isolated: boolean }, req: object) {
  return new Promise<{ status: number | undefined }>((resolve) => {
    let status: number | undefined;
    const res = {
      status(code: number) {
        status = code;
        return res;
      },
      json() {
        resolve({ status });
      },
    };
    userScope(true, access)(req as never, res as never, () => resolve({ status }));
  });
}

// #26 stage 3: the AI tools have no request, so they run as the user their signed call names.
test('while the role skips row-level security only the owner may call a tool (#116)', async () => {
  const make = (access: 'read' | 'write') => ({
    access,
    run: async () => ({ result: 'ok' }),
  });
  type Run = (input: unknown, context: unknown) => Promise<unknown>;
  const db = {
    async query() {
      return { rows: [] };
    },
  };
  const as = (owner: string) => ({ db, caller: { owner } });
  for (const access of ['read', 'write'] as const) {
    const [open] = toolsAsCaller([make(access)], { ownerUserId: 'owner-1', isolated: false });
    await assert.rejects((open?.run as unknown as Run)({}, as('someone-else')), /no access/);
    assert.deepEqual(await (open?.run as unknown as Run)({}, as('owner-1')), { result: 'ok' });
    // With the database keeping users apart, every caller runs as itself.
    const [apart] = toolsAsCaller([make(access)], { ownerUserId: 'owner-1', isolated: true });
    assert.deepEqual(await (apart?.run as unknown as Run)({}, as('someone-else')), {
      result: 'ok',
    });
  }
});

test('a read tool runs as the caller, a write tool sets the caller for its transaction', async () => {
  const seen: Array<string | undefined> = [];
  const make = (access: 'read' | 'write') => ({
    access,
    run: async () => {
      seen.push(currentUserId());
      return { result: 'ok' };
    },
  });
  const [read, write] = toolsAsCaller([make('read'), make('write')]);
  const queries: Call[] = [];
  const db = {
    async query(text: string, values?: unknown[]) {
      queries.push(values ? { text, values } : { text });
      return { rows: [] };
    },
  };
  const context = { db, caller: { owner: 'user-7' } };
  type Run = (input: unknown, context: unknown) => Promise<unknown>;
  await (read?.run as unknown as Run)({}, context);
  assert.deepEqual(seen, ['user-7']);
  assert.equal(queries.length, 0);
  await (write?.run as unknown as Run)({}, context);
  assert.deepEqual(queries[0], {
    text: 'SELECT set_config($1, $2, true)',
    values: ['app.user_id', 'user-7'],
  });
  assert.equal(
    seen[1],
    undefined,
    'a write tool sets the user on its transaction, not on the request',
  );
});
