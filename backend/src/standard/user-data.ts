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
