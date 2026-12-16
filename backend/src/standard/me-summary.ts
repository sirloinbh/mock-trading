// Managed file. Edit it in sirloinbh/project-standards templates/me-summary/backend/src/standard/
// Standard `GET /api/me/summary` (#1600, ADR-0033 section 2): counts and last activity of the signed-in user's data, no
// content, so the account center can show "my apps" without reading app content. The app lists the tables it counts in
// one config line. This file imports only types, so the central repository tests it with a fake. Docs:
// docs/me-summary.md in project-standards.
//
//   registerMeSummary(app, {                                     // after the shared sign-in sets req.user
//     app: 'study-log',
//     pool,
//     tables: [['textbooks', 'updated_at'], ['study_logs', 'updated_at'], ['exercise_attempts']],
//     serviceToken: process.env.ME_SUMMARY_TOKEN,                // shared-auth's token; unset = the service route is off
//   });
//
// The queries run in one transaction with `app.user_id` set (the row-level security of docs/user-data.md) and also
// say `WHERE user_id = $1`, so a table without a policy is still counted for that user alone.
import { createHash, timingSafeEqual } from 'node:crypto';

import type { Express, NextFunction, Request, Response } from 'express';

/** What a checked-out `pg` client offers. */
export type SummaryClient = {
  query: (text: string, values?: unknown[]) => Promise<{ rows: Record<string, unknown>[] }>;
};
/** What `new Pool()` of `pg` offers: a client to check out and give back. */
export type SummaryPool = {
  connect: () => Promise<SummaryClient & { release: () => void }>;
};

/** One counted table: its name, and the column that says when a row last changed (a timestamp), when it has one. */
export type SummaryTable = readonly [table: string, activityColumn?: string];

export type MeSummaryTable = { table: string; count: number; lastActivityAt: string | null };
/** The contract: no row content, only numbers and times. */
export type MeSummary = {
  app: string;
  generatedAt: string;
  total: number;
  lastActivityAt: string | null;
  tables: MeSummaryTable[];
};

export const ME_SUMMARY_PATH = '/api/me/summary';
/** The route for shared-auth over the private Docker network, outside `/api` so the proxy never forwards it. */
export const SERVICE_SUMMARY_PATH = '/internal/users/:userId/summary';

const NAME_PATTERN = /^[a-z_][a-z0-9_]*$/;
const USER_PATTERN = /^[A-Za-z0-9._:@-]{1,128}$/;

/** Checks the config once, at startup: names are put into SQL, so only plain identifiers pass. */
export function checkTables(tables: readonly SummaryTable[]): void {
  if (tables.length === 0) throw new Error('me summary: list at least one table');
  const seen = new Set<string>();
  for (const [table, column] of tables) {
    if (!NAME_PATTERN.test(table)) throw new Error(`me summary: not a plain table name: ${table}`);
    if (column !== undefined && !NAME_PATTERN.test(column)) throw new Error(`me summary: not a plain column name: ${column}`);
    if (seen.has(table)) throw new Error(`me summary: ${table} is listed twice`);
    seen.add(table);
  }
}

function asTime(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  const date = value instanceof Date ? value : new Date(String(value));
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

/** Counts the user's rows in each table and finds the latest activity. Row content is never selected. */
export async function readSummary(
  pool: SummaryPool,
  app: string,
  tables: readonly SummaryTable[],
  userId: string,
  now: Date = new Date(),
): Promise<MeSummary> {
  checkTables(tables);
  if (!USER_PATTERN.test(userId)) throw new Error('me summary: not a user id');
  const db = await pool.connect();
  try {
    await db.query('BEGIN READ ONLY');
    await db.query('SELECT set_config($1, $2, true)', ['app.user_id', userId]);
    const counted: MeSummaryTable[] = [];
    for (const [table, column] of tables) {
      const last = column ? `max("${column}")` : 'NULL';
      const { rows } = await db.query(`SELECT count(*)::int AS n, ${last} AS last FROM "${table}" WHERE user_id = $1`, [userId]);
      counted.push({ table, count: Number(rows[0]?.['n'] ?? 0), lastActivityAt: asTime(rows[0]?.['last']) });
    }
    await db.query('COMMIT');
    const times = counted.flatMap((entry) => (entry.lastActivityAt ? [entry.lastActivityAt] : []));
    return {
      app,
      generatedAt: now.toISOString(),
      total: counted.reduce((sum, entry) => sum + entry.count, 0),
      lastActivityAt: times.length ? times.reduce((a, b) => (a > b ? a : b)) : null,
      tables: counted,
    };
  } catch (error) {
    await db.query('ROLLBACK').catch(() => undefined);
    throw error;
  } finally {
    db.release();
  }
}

/** Compares two secrets without leaking where they differ (both are hashed to the same length first). */
export function sameToken(given: string | undefined, expected: string): boolean {
  if (!given) return false;
  const a = createHash('sha256').update(given).digest();
  const b = createHash('sha256').update(expected).digest();
  return timingSafeEqual(a, b);
}

function bearer(req: Request): string | undefined {
  const header = req.headers['authorization'];
  return typeof header === 'string' && header.startsWith('Bearer ') ? header.slice('Bearer '.length) : undefined;
}

export type MeSummaryOptions = {
  /** The app's name, as in the registry. */
  app: string;
  pool: SummaryPool;
  tables: readonly SummaryTable[];
  /** The token shared-auth sends (`Authorization: Bearer`). Unset or empty: the service route is not registered. */
  serviceToken?: string | undefined;
  now?: () => Date;
};

/** The two Express handlers, for an app that mounts them itself. */
export function meSummaryHandlers(options: MeSummaryOptions) {
  checkTables(options.tables);
  const now = options.now ?? (() => new Date());
  const send = (res: Response, next: NextFunction, userId: string) =>
    readSummary(options.pool, options.app, options.tables, userId, now()).then(
      (summary) => void res.set('cache-control', 'private, no-store').json(summary),
      next,
    );
  return {
    /** `GET /api/me/summary`: the signed-in user's own summary. 401 without `req.user`. */
    mine(req: Request, res: Response, next: NextFunction) {
      const user: unknown = (req as { user?: unknown }).user;
      const id = typeof user === 'object' && user !== null && 'id' in user ? user.id : undefined;
      if (typeof id !== 'string' || !USER_PATTERN.test(id)) {
        res.status(401).json({ error: 'Sign in required' });
        return;
      }
      void send(res, next, id);
    },
    /** `GET /internal/users/:userId/summary`: one user's summary for shared-auth. 401 without the service token. */
    forUser(req: Request, res: Response, next: NextFunction) {
      const token = options.serviceToken;
      if (!token || !sameToken(bearer(req), token)) {
        res.status(401).json({ error: 'Service token required' });
        return;
      }
      const userId = req.params['userId'];
      if (typeof userId !== 'string' || !USER_PATTERN.test(userId)) {
        res.status(400).json({ error: 'Not a user id' });
        return;
      }
      void send(res, next, userId);
    },
  };
}

/** Mounts both routes. Call it after the sign-in middleware, so `/api/me/summary` has `req.user`. */
export function registerMeSummary(app: Pick<Express, 'get'>, options: MeSummaryOptions): void {
  const handlers = meSummaryHandlers(options);
  app.get(ME_SUMMARY_PATH, handlers.mine);
  if (options.serviceToken) app.get(SERVICE_SUMMARY_PATH, handlers.forUser);
}
