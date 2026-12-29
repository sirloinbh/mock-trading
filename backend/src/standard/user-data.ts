// Managed file. Edit it in sirloinbh/project-standards templates/user-data/backend/src/standard/
// Shared per-user data pattern (#1350): every row belongs to one user (`user_id`), every query is scoped to the signed-in
// user, and Postgres row-level security (RLS) is a second guard if a query forgets the scope. This file imports only
// types, so the central repository tests it with a fake. Docs: docs/user-data.md in project-standards.
//
//   await db.query(userDataSql('entries', { owner: process.env.OWNER_USER_ID! }));  // the app's next migration
//   router.get('/entries', async (req, res) => {
//     const rows = await withUser(pool, userIdOf(req), (db) => db.query('SELECT * FROM entries'));  // RLS adds the scope
//     res.json(rows.rows);
//   });
//
// The in-app backup and restore use `exportUserBackup` and `restoreUserBackup` at the bottom of this file (#1631).
//
// The app connects as a role that is neither the table owner nor a superuser (both skip RLS unless the table is FORCEd,
// and a superuser always skips it). The migration below uses FORCE, so the table owner is covered too.
import type { Request } from 'express';

/** What a checked-out `pg` client offers. */
export type UserDataClient = {
  query: (text: string, values?: unknown[]) => Promise<{ rows: Record<string, unknown>[] }>;
};
/** What `new Pool()` of `pg` offers: a client to check out and give back. */
export type UserDataPool = {
  connect: () => Promise<UserDataClient & { release: () => void }>;
};

/** The setting RLS policies read. A request that never sets it sees no rows. */
export const USER_SETTING = 'app.user_id';

const NAME_PATTERN = /^[a-z_][a-z0-9_]*$/;
const OWNER_PATTERN = /^[A-Za-z0-9._:@-]{1,128}$/;

/** The signed-in user's id (`req.user.id`, set by the shared sign-in). Throws when there is none: a route must never run unscoped. */
export function userIdOf(req: Request): string {
  const user: unknown = (req as { user?: unknown }).user;
  if (typeof user === 'object' && user !== null && 'id' in user && typeof user.id === 'string' && user.id !== '') {
    return user.id;
  }
  throw new Error('No signed-in user on this request');
}

/**
 * Runs `work` in one transaction whose `app.user_id` is `userId`, so RLS shows that user's rows only. The setting is
 * local to the transaction (`set_config(..., true)`), so a pooled connection never carries a user to the next request.
 */
export async function withUser<T>(
  pool: UserDataPool,
  userId: string,
  work: (db: UserDataClient) => Promise<T>,
): Promise<T> {
  if (userId === '') throw new Error('withUser needs a user id');
  const db = await pool.connect();
  try {
    await db.query('BEGIN');
    await db.query('SELECT set_config($1, $2, true)', [USER_SETTING, userId]);
    const result = await work(db);
    await db.query('COMMIT');
    return result;
  } catch (error) {
    await db.query('ROLLBACK').catch(() => undefined);
    throw error;
  } finally {
    db.release();
  }
}

/**
 * The migration for one table: add `user_id`, give the existing rows to the owner, make it NOT NULL, index it, and turn
 * on RLS with a policy that allows only the rows of `app.user_id`. Safe to run twice. `owner` is the user id of the one
 * existing user; it is checked and quoted here, so pass the id itself, not SQL.
 */
export function userDataSql(table: string, options: { owner: string }): string {
  if (!NAME_PATTERN.test(table)) throw new Error(`Not a plain table name: ${table}`);
  if (!OWNER_PATTERN.test(options.owner)) throw new Error('The owner id has characters a user id does not use');
  const owner = `'${options.owner}'`;
  return `ALTER TABLE ${table} ADD COLUMN IF NOT EXISTS user_id text;
UPDATE ${table} SET user_id = ${owner} WHERE user_id IS NULL;
ALTER TABLE ${table} ALTER COLUMN user_id SET NOT NULL;
CREATE INDEX IF NOT EXISTS ${table}_user_id_idx ON ${table} (user_id);
ALTER TABLE ${table} ENABLE ROW LEVEL SECURITY;
ALTER TABLE ${table} FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS ${table}_user_isolation ON ${table};
CREATE POLICY ${table}_user_isolation ON ${table}
  USING (user_id = current_setting('${USER_SETTING}', true))
  WITH CHECK (user_id = current_setting('${USER_SETTING}', true));`;
}

export type CrossUserCase = {
  table: string;
  /** Inserts one valid row with this `user_id` (other columns as the app needs them) and returns its `id`. Runs inside `withUser`. */
  insert: (db: UserDataClient, userId: string) => Promise<unknown>;
  userA: string;
  userB: string;
};

/**
 * The shared cross-user test (#1350). Run it against the app's test Postgres, as a role that is not a superuser.
 * It returns the problems it found, so the app's test asserts `deepEqual(problems, [])`:
 * user B must not read, update or delete user A's row, and a row cannot be inserted for someone else.
 */
export async function crossUserProblems(pool: UserDataPool, test: CrossUserCase): Promise<string[]> {
  if (!NAME_PATTERN.test(test.table)) throw new Error(`Not a plain table name: ${test.table}`);
  const problems: string[] = [];
  const id = await withUser(pool, test.userA, (db) => test.insert(db, test.userA));
  const asB = <T>(work: (db: UserDataClient) => Promise<T>) => withUser(pool, test.userB, work);
  const count = (db: UserDataClient, userId: string) =>
    db.query(`SELECT count(*)::int AS n FROM ${test.table} WHERE id = $1`, [id]).then((r) => ({ userId, n: r.rows[0]?.['n'] }));

  if ((await asB((db) => count(db, test.userB))).n !== 0) problems.push(`${test.table}: user B can read user A's row`);
  const updated = await asB((db) => db.query(`UPDATE ${test.table} SET user_id = user_id WHERE id = $1 RETURNING id`, [id]));
  if (updated.rows.length > 0) problems.push(`${test.table}: user B can update user A's row`);
  const deleted = await asB((db) => db.query(`DELETE FROM ${test.table} WHERE id = $1 RETURNING id`, [id]));
  if (deleted.rows.length > 0) problems.push(`${test.table}: user B can delete user A's row`);
  if ((await withUser(pool, test.userA, (db) => count(db, test.userA))).n !== 1) {
    problems.push(`${test.table}: user A cannot read their own row`);
  }
  try {
    await asB((db) => test.insert(db, test.userA));
    problems.push(`${test.table}: user B can insert a row for user A`);
  } catch {
    // Refused by the WITH CHECK policy, as it should be.
  }
  const unscoped = await pool.connect();
  try {
    const rows = await unscoped.query(`SELECT count(*)::int AS n FROM ${test.table}`);
    if (rows.rows[0]?.['n'] !== 0 && rows.rows[0]?.['n'] !== undefined) problems.push(`${test.table}: a request with no user sees rows`);
  } finally {
    unscoped.release();
  }
  return problems;
}

/** The tables of one app's user data, parents before children (the order a restore inserts them in). */
export type BackupTables = readonly string[];
/** A backup file: the signed-in user's rows, by table. Each row is the table's columns, `user_id` included. */
export type UserBackup = { version: 1; tables: Record<string, Record<string, unknown>[]> };

function checkTables(tables: BackupTables): void {
  if (tables.length === 0) throw new Error('A backup needs at least one table');
  for (const table of tables) {
    if (!NAME_PATTERN.test(table)) throw new Error(`Not a plain table name: ${table}`);
  }
}

type Column = { name: string; type: string; generated: boolean; sequence: string | null };

async function columnsOf(db: UserDataClient, table: string): Promise<Column[]> {
  const { rows } = await db.query(
    `SELECT column_name::text AS name, data_type::text AS type, is_generated = 'ALWAYS' AS generated,
       pg_get_serial_sequence(format('%I.%I', table_schema, table_name), column_name) AS sequence
     FROM information_schema.columns WHERE table_schema = current_schema() AND table_name = $1 ORDER BY ordinal_position`,
    [table],
  );
  if (rows.length === 0) throw new Error(`The table ${table} does not exist`);
  return rows as Column[];
}

/**
 * The in-app backup (#1631): the signed-in user's rows of `tables`, nothing else. It runs inside `withUser`, so RLS
 * limits it, and each query also says `WHERE user_id = $1`. All tables are read from one snapshot. PostgreSQL writes the
 * values as JSON, so dates and times keep their exact value; bigint and numeric are text, because a JavaScript number
 * would round them. A whole-database dump stays an owner-role job in the deploy scripts.
 */
export async function exportUserBackup(pool: UserDataPool, userId: string, tables: BackupTables): Promise<UserBackup> {
  checkTables(tables);
  return withUser(pool, userId, async (db) => {
    const backup: UserBackup = { version: 1, tables: {} };
    // One statement sees one snapshot, so a child row never arrives without its parent.
    const parts: string[] = [];
    for (const table of tables) {
      const exact = (await columnsOf(db, table)).filter((c) => c.type === 'bigint' || c.type === 'numeric');
      const texts = exact.map((c) => ` || jsonb_build_object('${c.name}', t."${c.name}"::text)`).join('');
      parts.push(`(SELECT coalesce(jsonb_agg(to_jsonb(t)${texts}), '[]') FROM ${table} t WHERE user_id = $1) AS ${table}`);
    }
    const row = (await db.query(`SELECT ${parts.join(', ')}`, [userId])).rows[0];
    for (const table of tables) backup.tables[table] = row?.[table] as Record<string, unknown>[];
    return backup;
  });
}

/** Checks the shape of an uploaded backup before anything is changed. */
function readBackup(file: unknown, tables: BackupTables, complete: boolean): UserBackup['tables'] {
  const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
  if (!isObject(file) || file['version'] !== 1) throw new Error('This backup version is not supported');
  const content = file['tables'];
  if (!isObject(content)) throw new Error('The backup has no tables');
  for (const name of Object.keys(content)) {
    if (!tables.includes(name)) throw new Error(`The backup has a table this app does not restore: ${name}`);
  }
  const result: UserBackup['tables'] = {};
  for (const table of tables) {
    if (complete && !Object.hasOwn(content, table)) throw new Error(`The backup is incomplete, nothing was changed: ${table} is missing`);
    const rows: unknown = Object.hasOwn(content, table) ? content[table] : [];
    if (!Array.isArray(rows)) throw new Error(`The backup rows of ${table} are not a list`);
    result[table] = rows.map((row: unknown) => {
      if (!isObject(row)) throw new Error(`A row of ${table} is not an object`);
      return row;
    });
  }
  return result;
}

/**
 * The in-app restore (#1631), in one transaction as the signed-in user. Every `user_id` in the file is replaced by the
 * signed-in user's id, so a file made by someone else lands in this user's account and never in theirs. It touches no
 * other user's rows. `mode: 'empty'` (the default) refuses when this user already has rows in these tables; `mode:
 * 'replace'` deletes this user's rows first, children before parents, and refuses a file that lacks one of `tables`.
 * Ids are kept and the id counters move past them (#1785). Returns how many rows went into each table.
 */
export async function restoreUserBackup(
  pool: UserDataPool,
  userId: string,
  tables: BackupTables,
  backup: unknown,
  options: { mode?: 'empty' | 'replace' } = {},
): Promise<Record<string, number>> {
  checkTables(tables);
  const content = readBackup(backup, tables, options.mode === 'replace');
  return withUser(pool, userId, async (db) => {
    // No other insert may take an id between reading a counter and moving it.
    await db.query(`LOCK TABLE ${tables.join(', ')} IN SHARE ROW EXCLUSIVE MODE`);
    if (options.mode === 'replace') {
      for (const table of [...tables].reverse()) await db.query(`DELETE FROM ${table} WHERE user_id = $1`, [userId]);
    } else {
      for (const table of tables) {
        const existing = await db.query(`SELECT count(*)::int AS n FROM ${table} WHERE user_id = $1`, [userId]);
        if ((existing.rows[0]?.['n'] ?? 0) !== 0) throw new Error(`Restore needs empty tables for this user; ${table} has rows`);
      }
    }
    const counts: Record<string, number> = {};
    for (const table of tables) {
      const rows = (content[table] ?? []).map((row) => ({ ...row, user_id: userId }));
      if (rows.length > 0) await insertRows(db, table, rows);
      counts[table] = rows.length;
    }
    return counts;
  });
}

async function insertRows(db: UserDataClient, table: string, rows: Record<string, unknown>[]): Promise<void> {
  const columns = await columnsOf(db, table);
  const inFile = new Set(rows.flatMap((row) => Object.keys(row)));
  for (const name of inFile) {
    if (!columns.some((c) => c.name === name)) throw new Error(`The backup has a column ${table} does not have: ${name}`);
  }
  // Only the columns the file has, so a column added later takes its default; the database fills generated columns itself.
  const used = columns.filter((c) => inFile.has(c.name) && !c.generated);
  const names = used.map((c) => `"${c.name}"`).join(', ');
  await db.query(
    `INSERT INTO ${table} (${names}) OVERRIDING SYSTEM VALUE SELECT ${names} FROM jsonb_populate_recordset(NULL::${table}, $1::jsonb)`,
    [JSON.stringify(rows)],
  );
  for (const { name, sequence } of used) {
    if (sequence === null) continue;
    // RLS hides other users' rows from max(), so the counter only ever moves up. An id near the end of the range would leave no
    // new ids for anyone, so it is refused.
    const { rows: found } = await db.query(
      `SELECT max(t."${name}") > (SELECT seqmax / 2 FROM pg_sequence WHERE seqrelid = $1::regclass) AS "tooHigh" FROM ${table} t`,
      [sequence],
    );
    if (found[0]?.['tooHigh'] === true) throw new Error(`The backup has an id in ${table} that is too high`);
    await db.query(
      `SELECT setval($1::regclass, m.id) FROM (SELECT max("${name}") AS id FROM ${table}) m, ${sequence} s WHERE m.id > s.last_value OR (m.id = s.last_value AND NOT s.is_called)`,
      [sequence],
    );
  }
}
