import assert from 'node:assert/strict';
import { generateKeyPairSync, randomUUID, sign } from 'node:crypto';
import { test } from 'node:test';

import { Pool } from 'pg';

import { tools } from '../src/ai-tools.js';
import { createApp } from '../src/app.js';
import { listen, resetDatabase } from './helpers.js';
import { testDatabase } from './test-database.js';

// #49 The read-only AI tool list_holdings, called the way shared-ai calls it: a short-lived EdDSA token.
const url = await testDatabase();

test('the app serves one read tool with a snake_case name and a bounded input', async () => {
  assert.deepEqual(
    tools.map((tool) => tool.name),
    ['list_holdings'],
  );
  const [tool] = tools;
  assert.equal(tool!.access, 'read');
  assert.equal(tool!.action, 'read');
  assert.ok(tool!.input['~standard'].jsonSchema?.input({ target: 'draft-2020-12' }));
  assert.equal((await tool!.input['~standard'].validate({})).issues, undefined);
  assert.ok((await tool!.input['~standard'].validate({ limit: 0 })).issues);
  assert.ok((await tool!.input['~standard'].validate({ limit: 501 })).issues);
});

const keys = generateKeyPairSync('ed25519');
const publicPem = keys.publicKey
  .export({ type: 'spki', format: 'pem' })
  .toString()
  .replace(/\n/g, '\n');
function token(tool: string, scope = 'mock-trading:read') {
  const part = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const iat = Math.floor(Date.now() / 1000);
  const head = part({ alg: 'EdDSA', typ: 'JWT' });
  const body = part({
    iss: 'shared-ai',
    aud: 'mock-trading',
    sub: 'owner',
    client: 'service:news-digest',
    scope,
    iat,
    exp: iat + 60,
    jti: randomUUID(),
    tool,
  });
  return `${head}.${body}.${sign(null, Buffer.from(`${head}.${body}`), keys.privateKey).toString('base64url')}`;
}

test(
  'list_holdings lists the held securities of the open account, names and symbols only',
  { skip: !url },
  async (t) => {
    const pool = new Pool({ connectionString: url });
    t.after(() => pool.end());
    await resetDatabase(pool);
    const securities = await pool.query<{ id: string; symbol: string }>(
      `INSERT INTO securities (market, symbol, name, kind, currency, active) VALUES
       ('KOSPI', '005930', '삼성전자', 'stock', 'KRW', true),
       ('NASDAQ', 'AAPL', 'Apple Inc', 'stock', 'USD', true),
       ('KOSPI', '000660', 'SK하이닉스', 'stock', 'KRW', true)
     RETURNING id, symbol`,
    );
    const id = (symbol: string) => securities.rows.find((row) => row.symbol === symbol)!.id;
    const account = await pool.query<{ id: string }>(
      'INSERT INTO mock_accounts (initial_cash_krw, cash_krw) VALUES (1000000, 1000000) RETURNING id',
    );
    await pool.query(
      `INSERT INTO mock_holdings (account_id, security_id, quantity, cost_krw) VALUES
       ($1, $2, 3, 210000), ($1, $3, 1, 300000)`,
      [account.rows[0]!.id, id('005930'), id('AAPL')],
    );
    const { server, port } = await listen(createApp(pool, { toolsPublicKey: publicPem }));
    t.after(() => void server.close());
    const call = async (path: string, tool: string, body?: object, scope?: string) => {
      const response = await fetch(`http://127.0.0.1:${port}${path}`, {
        method: body ? 'POST' : 'GET',
        headers: {
          authorization: `Bearer ${token(tool, scope)}`,
          'content-type': 'application/json',
        },
        ...(body ? { body: JSON.stringify(body) } : {}),
      });
      return { status: response.status, data: (await response.json()) as Record<string, unknown> };
    };
    const listed = await call('/internal/tools', '@list');
    assert.equal(listed.status, 200);
    assert.deepEqual(
      (listed.data['tools'] as { name: string }[]).map((tool) => tool.name),
      ['list_holdings'],
    );
    const held = await call('/internal/tools/list_holdings', 'list_holdings', { limit: 200 });
    assert.equal(held.status, 200);
    assert.deepEqual(held.data['result'], [
      { symbol: '005930', name: '삼성전자', market: 'KOSPI', currency: 'KRW' },
      { symbol: 'AAPL', name: 'Apple Inc', market: 'NASDAQ', currency: 'USD' },
    ]);
    assert.ok(!JSON.stringify(held.data).includes('210000'));
    // #116 An open account of another user is not listed, whether or not row-level security applies.
    await pool.query(
      `INSERT INTO mock_accounts (initial_cash_krw, cash_krw, user_id) VALUES (1000000, 1000000, 'other-user')`,
    );
    await pool.query(
      `INSERT INTO mock_holdings (account_id, security_id, quantity, cost_krw, user_id)
       SELECT id, $1, 1, 1000, 'other-user' FROM mock_accounts WHERE user_id = 'other-user'`,
      [id('000660')],
    );
    const same = await call('/internal/tools/list_holdings', 'list_holdings', { limit: 200 });
    assert.deepEqual(
      (same.data['result'] as { symbol: string }[]).map((row) => row.symbol),
      ['005930', 'AAPL'],
    );
    // The scope is required, and a closed account holds nothing for the tool.
    assert.equal(
      (await call('/internal/tools/list_holdings', 'list_holdings', {}, 'mock-trading:write'))
        .status,
      403,
    );
    await pool.query('UPDATE mock_accounts SET closed_at = now()');
    const none = await call('/internal/tools/list_holdings', 'list_holdings', {});
    assert.deepEqual(none.data['result'], []);
  },
);

test('without the public key the tool routes are not served', { skip: !url }, async (t) => {
  const pool = new Pool({ connectionString: url });
  t.after(() => pool.end());
  // Not under /api, so the answer is Express's own 404 page, not the app's JSON.
  const { server, port } = await listen(createApp(pool));
  t.after(() => void server.close());
  assert.equal((await fetch(`http://127.0.0.1:${port}/internal/tools`)).status, 404);
});
