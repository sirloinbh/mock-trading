// Who is asking (#577, epic sirloinbh/project-standards#1321). The sign-in sets `req.user`; `userScope` keeps that
// user for the rest of the request, and `scopedPool` tells Postgres who it is on every connection the request
// uses (`app.user_id`, the setting the row-level security policies read). Code that has no request (jobs,
// migrations) uses the plain pool and sets nothing.
import { AsyncLocalStorage } from 'node:async_hooks';

import type { NextFunction, Request, RequestHandler, Response } from 'express';
import type { Pool, PoolClient } from 'pg';

/** The setting the row-level security policies read. */
const USER_SETTING = 'app.user_id';
/** The user of a local run with no sign-in (NODE_ENV=development or test). */
export const LOCAL_USER_ID = 'local';

const current = new AsyncLocalStorage<{ userId: string }>();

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
export function userScope(authEnabled: boolean): RequestHandler {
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
 * whose `app.user_id` is the signed-in user; outside a request it is the plain pool.
 */
export function scopedPool(pool: Pool): Pool {
  // A test double that only has `query` cannot hand out a connection to scope; real pools always can.
  if (typeof pool.connect !== 'function') return pool;
  return new Proxy(pool, {
    get(target, property, receiver) {
      if (property === 'connect') {
        return (...args: unknown[]) => {
          const userId = currentUserId();
          if (userId === undefined || args.length > 0)
            return (target.connect as (...a: unknown[]) => unknown)(...args);
          return scopedClient(target, userId);
        };
      }
      if (property === 'query') {
        return async (...args: unknown[]) => {
          const userId = currentUserId();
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
