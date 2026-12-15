import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';

import type { Pool } from 'pg';

import { createApp } from '../src/app.js';
import { listenLocally } from './standard/api.js';
import { migrationFiles } from './test-database.js';

type Call = (
  path: string,
  init?: { method?: string; body?: unknown; headers?: Record<string, string> },
) => Promise<{ status: number; data: Record<string, unknown> }>;

/** Serves `app` on a port that fetch accepts (see standard/api.ts). */
export async function listen(app: ReturnType<typeof createApp>) {
  const server = createServer(app);
  const port = await listenLocally(server);
  return { server, port };
}

export async function withApi(
  pool: Pool,
  run: (call: Call) => Promise<void>,
  options: Parameters<typeof createApp>[1] = {},
) {
  const { server, port } = await listen(createApp(pool, options));
  try {
    await run(async (path, init = {}) => {
      const response = await fetch(`http://127.0.0.1:${port}${path}`, {
        method: init.method ?? 'GET',
        headers: {
          ...(init.body === undefined ? {} : { 'content-type': 'application/json' }),
          ...init.headers,
        },
        ...(init.body === undefined ? {} : { body: JSON.stringify(init.body) }),
      });
      // 204 No Content has no body.
      const text = await response.text();
      return {
        status: response.status,
        data: (text ? JSON.parse(text) : {}) as Record<string, unknown>,
      };
    });
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    );
  }
}

/**
 * Puts the test DB back to an empty, fully migrated schema: drops the `public` schema with everything in it (CASCADE)
 * and applies every migration file. Use it in a test's reset instead of a hand-written `DROP TABLE` list, so a new
 * table with a foreign key never breaks another file's reset.
 */
export async function resetDatabase(pool: Pool) {
  // One connection for all of it: a migration's `SET TIME ZONE` lasts for the session, and must not stay on a pooled
  // connection, where it would make the time zone of a later request depend on which connection it got.
  const client = await pool.connect();
  try {
    await client.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public');
    for (const sql of await migrationFiles()) await client.query(sql);
    await client.query('RESET TIME ZONE');
  } finally {
    client.release();
  }
}

/** Runs a migration file from database/migrations against the test DB (they are all safe to re-run). */
export async function runMigration(pool: Pool, file: string) {
  const sql = await readFile(new URL(`../../database/migrations/${file}`, import.meta.url), 'utf8');
  await pool.query(sql);
}
