import { randomBytes } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { after } from 'node:test';

import { Client } from 'pg';

// Backend test files run in parallel. Each DB test file gets an empty database of its own, made through the
// maintenance database (CREATE DATABASE, not a template clone), migrated with every file of database/migrations, and
// dropped when the file ends. So a file can TRUNCATE, re-run migrations, commit and send requests at once without
// seeing another file's rows, and no test ever connects to the TEST_DATABASE_URL database itself (a template that
// other tests clone must have no session, #1287).

/** Copies look like trading_test_c<pid>_<hex>, so leftovers of a killed run can be found and matched to their process. */
const copyPrefix = (base: string) => `${base}_c`;

function alive(pid: number) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    // EPERM: the process exists but belongs to someone else.
    return (error as NodeJS.ErrnoException).code === 'EPERM';
  }
}

const quoted = (name: string) => `"${name.replaceAll('"', '""')}"`;

const migrationsDir = new URL('../../database/migrations/', import.meta.url);

/** The SQL of every migration file, in name order. */
export async function migrationFiles() {
  const names = (await readdir(migrationsDir)).filter((name) => name.endsWith('.sql')).sort();
  return Promise.all(names.map((name) => readFile(new URL(name, migrationsDir), 'utf8')));
}

/**
 * The URL of a fresh, migrated database for this file, or undefined when TEST_DATABASE_URL is not set (DB tests are
 * then skipped). Call it once at the top of a test file: `const url = await testDatabase();`. The database is dropped
 * after the file's tests, also when they fail.
 */
export async function testDatabase(): Promise<string | undefined> {
  const source = process.env['TEST_DATABASE_URL'];
  if (!source) return undefined;
  const base = decodeURIComponent(new URL(source).pathname.slice(1));
  const name = `${copyPrefix(base)}${process.pid}_${randomBytes(4).toString('hex')}`;
  // The maintenance database: CREATE and DROP DATABASE cannot run while connected to the database they change.
  const adminUrl = new URL(source);
  adminUrl.pathname = '/postgres';
  const admin = new Client({ connectionString: adminUrl.toString() });
  await admin.connect();
  try {
    await dropLeftovers(admin, base);
    await admin.query(`CREATE DATABASE ${quoted(name)}`);
  } finally {
    await admin.end();
  }
  // Registered on the file's root, so it runs after every test and its own t.after hooks (which end the pools).
  after(async () => {
    await dropCopy(adminUrl.toString(), name);
  });
  const url = new URL(source);
  url.pathname = `/${name}`;
  const migrated = new Client({ connectionString: url.toString() });
  await migrated.connect();
  try {
    for (const sql of await migrationFiles()) await migrated.query(sql);
  } finally {
    await migrated.end();
  }
  return url.toString();
}

/**
 * Drops one copy. `pool.end()` returns once the pool has asked its clients to end, not once the server has closed
 * their backends, so right after a file's last test a backend can still be shutting down. DROP DATABASE ... WITH
 * (FORCE) would terminate it mid-shutdown and its client would get a fatal 57P01 error that nothing listens to. So a
 * plain DROP goes first: PostgreSQL itself waits up to about 5 s for the other sessions to go away before it answers
 * 55006 ("in use"). Only then FORCE, so a pool a failed test left open still cannot keep the copy alive.
 */
async function dropCopy(adminUrl: string, name: string) {
  const dropper = new Client({ connectionString: adminUrl });
  await dropper.connect();
  try {
    try {
      await dropper.query(`DROP DATABASE IF EXISTS ${quoted(name)}`);
      return;
    } catch (error) {
      if ((error as { code?: string }).code !== '55006') throw error;
    }
    console.error(
      `test-database: ${name} still had connections after the wait, dropping it with FORCE`,
    );
    await dropper.query(`DROP DATABASE IF EXISTS ${quoted(name)} WITH (FORCE)`);
  } finally {
    await dropper.end();
  }
}

/** Drops copies whose test process is gone (a run killed before its after hooks). */
async function dropLeftovers(admin: Client, base: string) {
  const prefix = copyPrefix(base);
  const { rows } = await admin.query<{ datname: string }>(
    'SELECT datname FROM pg_database WHERE starts_with(datname, $1)',
    [prefix],
  );
  for (const { datname } of rows) {
    const pid = Number(/^(\d+)_[0-9a-f]+$/.exec(datname.slice(prefix.length))?.[1]);
    if (!Number.isInteger(pid) || alive(pid)) continue;
    // Another file may be dropping the same leftover at the same moment; either way it is gone.
    await admin
      .query(`DROP DATABASE IF EXISTS ${quoted(datname)} WITH (FORCE)`)
      .catch(() => undefined);
  }
}
