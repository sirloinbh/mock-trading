// Who is asking (#577, epic sirloinbh/project-standards#1321). The sign-in sets `req.user`; `userScope` keeps that
// user for the rest of the request, and `scopedPool` tells Postgres who it is on every connection the request
// uses (`app.user_id`, the setting the row-level security policies read). Code that has no request (jobs,
// migrations) uses the plain pool and sets nothing.
import { AsyncLocalStorage } from 'node:async_hooks';

import type { NextFunction, Request, RequestHandler, Response } from 'express';
import type { Pool, PoolClient } from 'pg';

import { HttpError } from './standard/http.js';

/** The setting the row-level security policies read. */
const USER_SETTING = 'app.user_id';
/** The user of a local run with no sign-in (NODE_ENV=development or test). */
export const LOCAL_USER_ID = 'local';

const current = new AsyncLocalStorage<{ userId: string }>();

/**
 * Who may use the API (#26). `ownerUserId` is the shared-auth id of the one user who has data today (OWNER_USER_ID).
 * `isolated` is true when the database role cannot skip row-level security (`dbIsolated`); until it is, the rows of
 * different users are not kept apart by the database, so only the owner is let in.
 */
export type Access = { ownerUserId: string | undefined; isolated: boolean };

/**
 * For a route that acts on single-owner data: the one KakaoTalk connection and the daily pick run, which buys for the
 * owner (#140). Mounted on the route itself, so the check and the route match the same requests. Register it after
 * `userScope`.
 */
export function requireOwner(access?: Access): RequestHandler {
  return (_req, res, next) => {
    if (access && currentUserId() !== access.ownerUserId) {
      res.status(403).json({ error: 'This account has no access to this yet' });
      return;
    }
    next();
  };
}

/** Whether the connection's role is subject to row-level security: not a superuser and without BYPASSRLS. */
export async function dbIsolated(pool: Pick<Pool, 'query'>): Promise<boolean> {
  const { rows } = await pool.query<{ isolated: boolean }>(
    'SELECT NOT (rolsuper OR rolbypassrls) AS isolated FROM pg_roles WHERE rolname = current_user',
  );
  return rows[0]?.isolated === true;
}

/** Reads the access rule at startup. Refuses to start when nothing keeps users apart and the owner is unknown. */
export async function accessFromEnv(
  pool: Pick<Pool, 'query'>,
  env: Record<string, string | undefined> = process.env,
): Promise<Access> {
  const isolated = await dbIsolated(pool);
  const ownerUserId = env['OWNER_USER_ID'] || undefined;
  if (!isolated && !ownerUserId) {
    throw new Error(
      'OWNER_USER_ID is required: the database role skips row-level security, so only the owner may use the API',
    );
  }
  return { ownerUserId, isolated };
}

/** The signed-in user of the running request, or undefined outside a request. */
export function currentUserId(): string | undefined {
  return current.getStore()?.userId;
}

/** The id of the signed-in user (`req.user.id`), or undefined when there is no sign-in or the id is empty. */
function userIdOf(req: Request): string | undefined {
  const user: unknown = (req as { user?: unknown }).user;
  if (
    typeof user === 'object' &&
    user !== null &&
    'id' in user &&
    typeof user.id === 'string' &&
    user.id !== ''
  ) {
    return user.id;
  }
  return undefined;
}

/**
 * Keeps the user for the rest of the request. With the sign-in on, a request with no user is refused (the sign-in
 * middleware already did that; this is the second guard). With it off (local run), every request is `LOCAL_USER_ID`.
 */
export function userScope(authEnabled: boolean, access?: Access): RequestHandler {
  return (req: Request, res: Response, next: NextFunction) => {
    const userId = userIdOf(req) ?? (authEnabled ? undefined : LOCAL_USER_ID);
    // The one route the sign-in lets through with no session (the health check): it touches no user data.
    if (userId === undefined && req.path === '/health') {
      next();
      return;
    }
    if (userId === undefined) {
      res.status(401).json({ error: 'Sign in required' });
      return;
    }
    // While the role skips row-level security only the owner is let in; the single-owner routes use `requireOwner`.
    if (access && userId !== access.ownerUserId && !access.isolated) {
      res.status(403).json({ error: 'This account has no access to this yet' });
      return;
    }
    current.run({ userId }, next);
  };
}

async function scopedClient(pool: Pool, userId: string): Promise<PoolClient> {
  const client = await pool.connect();
  try {
    await client.query('SELECT set_config($1, $2, false)', [USER_SETTING, userId]);
  } catch (error) {
    client.release(true);
    throw error;
  }
  const release = client.release.bind(client);
  // The user must never reach the next request on a pooled connection: reset it, or destroy the connection.
  client.release = (destroy?: boolean | Error) => {
    if (destroy) return release(destroy);
    client.query('RESET ' + USER_SETTING).then(
      () => release(),
      () => release(true),
    );
  };
  return client;
}

/**
 * The pool a request uses. Inside a request (`userScope` ran) every `connect()` and `query()` runs on a connection
 * whose `app.user_id` is the signed-in user; outside a request it is the plain pool. With `fixedUserId` every
 * connection runs as that user, request or not: the jobs, the Kakao skill and the Kakao notices act for the owner
 * until they are made multi-user (#26).
 */
export function scopedPool(pool: Pool, fixedUserId?: string): Pool {
  // A test double that only has `query` cannot hand out a connection to scope; real pools always can.
  if (typeof pool.connect !== 'function') return pool;
  return new Proxy(pool, {
    get(target, property, receiver) {
      if (property === 'connect') {
        return (...args: unknown[]) => {
          const userId = fixedUserId ?? currentUserId();
          if (userId === undefined || args.length > 0)
            return (target.connect as (...a: unknown[]) => unknown)(...args);
          return scopedClient(target, userId);
        };
      }
      if (property === 'query') {
        return async (...args: unknown[]) => {
          const userId = fixedUserId ?? currentUserId();
          if (userId === undefined) return (target.query as (...a: unknown[]) => unknown)(...args);
          const client = await scopedClient(target, userId);
          try {
            return await (client.query as (...a: unknown[]) => unknown)(...args);
          } finally {
            client.release();
          }
        };
      }
      const value: unknown = Reflect.get(target, property, receiver);
      return typeof value === 'function'
        ? (value as (...a: unknown[]) => unknown).bind(target)
        : value;
    },
  });
}

/** Runs `work` as `userId`: with the scoped pool its queries run on connections whose `app.user_id` is that user. */
function runAsUser<T>(userId: string, work: () => T): T {
  return current.run({ userId }, work);
}

/**
 * The AI tools run for the user the signed call names (`caller.owner`) (#26, stage 3). A read tool queries the pool,
 * so it runs inside `runAsUser`; a write tool gets a transaction client opened before the call, so the user is set
 * for that transaction only (`set_config(..., true)`).
 *
 * With `access` given and the role skipping row-level security (`isolated` false), only the owner's calls run (#116):
 * the tool routes sit outside `/api`, so `userScope` never sees them and nothing else keeps another user out.
 */
export function toolsAsCaller<
  T extends { access: 'read' | 'write'; run: (...args: never[]) => Promise<unknown> },
>(list: readonly T[], access?: Access): T[] {
  return list.map((tool) => ({
    ...tool,
    run: async (
      input: unknown,
      context: { db: { query: Pool['query'] }; caller: { owner: string } },
    ) => {
      if (access && !access.isolated && context.caller.owner !== access.ownerUserId) {
        throw new HttpError(403, 'This account has no access to this yet');
      }
      const run = tool.run as unknown as (i: unknown, c: unknown) => Promise<unknown>;
      if (tool.access === 'read') return runAsUser(context.caller.owner, () => run(input, context));
      await context.db.query('SELECT set_config($1, $2, true)', [
        USER_SETTING,
        context.caller.owner,
      ]);
      return run(input, context);
    },
  }));
}
