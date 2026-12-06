import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

import type { Pool } from 'pg';
import { z } from 'zod/v4';

import { createApp } from '../src/app.js';
import type { KakaoService } from '../src/kakao/service.js';
import { document, operations } from '../src/openapi.js';
import { buildOpenApi, schemaOf } from '../src/standard/openapi.js';

type Layer = {
  route?: { path: string; methods: Record<string, boolean> };
  handle?: { stack?: Layer[] };
  matchers?: ((path: string) => unknown)[];
};
const accounts = '/api/mock/accounts';
// Express does not keep the path a router is mounted on, so the mounts are listed here in the order the app
// registers them, per parent prefix. The walk checks each against the router's own matcher and fails on a
// mismatch or a leftover, so a changed or new mount cannot slip by.
const mounts: Record<string, string[]> = {
  '': [
    '/api/backup',
    '/api/kakao',
    `${accounts}/:accountId/orders`,
    `${accounts}/:accountId/holdings`,
    `${accounts}/:accountId/snapshots`,
    `${accounts}/:accountId/return`,
    accounts,
    '/api/mock/quotes',
    `${accounts}/:accountId/positions`,
    '/api/mock/positions',
    `${accounts}/:accountId/next-day-questions`,
    '/api/prices',
    '/api/news',
    '/api/picks',
  ],
};
function walk(stack: Layer[], prefix: string): string[] {
  const expected = [...(mounts[prefix] ?? [])];
  const found = stack.flatMap((layer) => {
    if (layer.route) {
      const path = layer.route.path === '/' ? prefix : prefix + layer.route.path;
      return Object.keys(layer.route.methods).map((m) => `${m.toUpperCase()} ${path}`);
    }
    if (!layer.handle?.stack) return [];
    const mount = expected.shift();
    if (!mount || !layer.matchers?.[0]?.(mount))
      throw new Error(`Router mounted at an unlisted path (expected ${mount}); update mounts`);
    return walk(layer.handle.stack, prefix + mount);
  });
  if (expected.length) throw new Error(`Mounts not registered: ${expected.join(', ')}`);
  return found;
}
function registeredRoutes(instance: ReturnType<typeof app>) {
  return walk((instance as unknown as { router: { stack: Layer[] } }).router.stack, '');
}

// Routes are only registered here, never called, so no database is needed. The server always passes a jobs status
// handler, so a stub stands in for it and GET /api/jobs/status is checked like every other route.
const app = () =>
  createApp({} as Pool, {
    jobsStatus: (_req, res) => void res.end(),
    // #311 The Kakao routes exist only with a service; a stub registers them.
    kakao: { service: {} as KakaoService },
  });

test('docs/openapi.json is up to date with the operation table', async () => {
  const committed = JSON.parse(
    await readFile(new URL('../../docs/openapi.json', import.meta.url), 'utf8'),
  ) as unknown;
  assert.deepEqual(
    committed,
    JSON.parse(JSON.stringify(document)),
    'run `npm run openapi -w backend` and commit',
  );
});

test('the operation table and the registered routes are the same set', () => {
  const routes = registeredRoutes(app());
  assert.deepEqual(Object.keys(operations).sort(), [...routes].sort());
});

test('API paths start with /api and use lowercase words joined by hyphens', () => {
  const routes = registeredRoutes(app());
  assert.ok(routes.includes('GET /api/health'));
  for (const route of routes)
    assert.match(route, /^[A-Z]+ \/api(\/(:\w+|[a-z0-9]+(-[a-z0-9]+)*(\.[a-z0-9]+)?))*$/);
});

test('guarded routes document the sign-in, 401 and 429; the public route does not', () => {
  const paths = document.paths as Record<
    string,
    Record<string, { security?: unknown[]; responses: Record<string, unknown> }>
  >;
  assert.deepEqual(document.security, [{ session: [] }]);
  assert.equal(document.components.securitySchemes.session.in, 'cookie');
  assert.deepEqual(paths['/api/health']!['get']!.security, []);
  assert.ok(!('401' in paths['/api/health']!['get']!.responses));
  assert.ok('401' in paths['/api/me']!['get']!.responses);
  assert.ok('429' in paths['/api/me']!['get']!.responses);
});

test('formats stay in the document whether they are the type or a check', () => {
  // z.int() also carries the safe integer bounds.
  assert.partialDeepStrictEqual(schemaOf(z.int().min(1)), { type: 'integer', minimum: 1 });
  assert.equal(schemaOf(z.uuid())['format'], 'uuid');
  assert.equal(schemaOf(z.email())['format'], 'email');
  assert.equal(schemaOf(z.iso.date())['format'], 'date');
  assert.equal(schemaOf(z.iso.datetime())['format'], 'date-time');
  assert.equal(schemaOf(z.string().min(1).max(20))['maxLength'], 20);
});

test('a request body and a query become components and parameters', () => {
  const doc = buildOpenApi({
    title: 'Test API',
    description: 'test',
    operations: {
      'POST /api/items': {
        summary: 'Create',
        body: ['CreateItem', z.object({ name: z.string().min(1) })],
        status: [201, 400],
      },
      'GET /api/items/:id': { summary: 'Read', status: [200, 404] },
      'GET /api/items': {
        summary: 'List',
        query: z.object({ q: z.string().optional(), page: z.int().min(1) }),
        status: [200],
      },
    },
  });
  const paths = doc.paths as Record<
    string,
    Record<
      string,
      {
        parameters?: { name: string; required: boolean; schema: unknown }[];
        responses: Record<string, unknown>;
      }
    >
  >;
  assert.ok('413' in paths['/api/items']!['post']!.responses);
  assert.ok(!('413' in paths['/api/items']!['get']!.responses));
  const parameters = paths['/api/items']!['get']!.parameters!;
  assert.deepEqual(
    parameters.map((p) => [p.name, p.required]),
    [
      ['q', false],
      ['page', true],
    ],
  );
  assert.deepEqual(parameters[0]!.schema, { type: 'string' });
  assert.partialDeepStrictEqual(parameters[1]!.schema, { type: 'integer', minimum: 1 });
  assert.equal(paths['/api/items/{id}']!['get']!.parameters![0]!.required, true);
  assert.deepEqual(
    (doc.components.schemas as Record<string, { required: string[] }>)['CreateItem']!.required,
    ['name'],
  );
});

test('a type JSON Schema cannot express fails instead of being skipped', () => {
  assert.throws(() => schemaOf(z.date()), /Date cannot be represented/);
});

type Responses = Record<
  string,
  Record<string, { responses: Record<string, Record<string, unknown>> }>
>;

test('every guarded route documents 401, 429 and 503; the health check none of them', () => {
  const paths = document.paths as Responses;
  for (const [path, methods] of Object.entries(paths)) {
    for (const [method, op] of Object.entries(methods)) {
      const codes = Object.keys(op.responses);
      const expected = path === '/api/health' ? [] : ['401', '429', '503'];
      for (const code of expected)
        assert.ok(codes.includes(code), `${method} ${path} lists ${code}`);
    }
  }
});

test('the mock routes list what their handlers answer', () => {
  const paths = document.paths as Responses;
  assert.ok('409' in paths['/api/mock/accounts/{accountId}/orders/preview']!['get']!.responses);
  assert.ok('502' in paths['/api/mock/accounts/{accountId}/positions']!['post']!.responses);
});
