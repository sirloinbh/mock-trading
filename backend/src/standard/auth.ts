// Managed file. Edit it in sirloinbh/project-standards templates/app/backend/src/standard/
// The shared sign-in for the API (ADR-0015, #550, #551). Every /api request except /api/health needs a
// session from sirloinbh/shared-auth, checked over the private `shared-auth` Docker network.
//
//   const app = createApp(pool, { auth: sharedAuth() });   // server.ts
//   if (options.auth) app.use('/api', options.auth);         // app.ts, before every route
//   app.get('/api/me', meHandler);                           // app.ts, from @sirloinbh/auth-client
import { createAuthMiddleware } from '@sirloinbh/auth-client';

// The app's registry name. shared-auth reads it (X-Sirloinbh-App) to refuse a non-owner in an owner-only app (#1592).
export const APP_NAME = 'mock-trading';

// One user may make this many API requests per minute (#1326); a runaway client or a scripted account gets 429.
export const USER_LIMIT = { max: 600, windowMs: 60_000 };

const WRITE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
export const CROSS_SITE_WRITE_MESSAGE = 'Requests that change data must come from this app';
type WriteRequest = { method: string; headers: { cookie?: string | undefined; [name: string]: string | string[] | undefined } };
type WriteResponse = { status(code: number): WriteResponse; json(body: unknown): unknown };

/**
 * True when a browser says a write came from another origin (#1455, ASVS V4). Browsers send `Sec-Fetch-Site` on
 * every request and a page cannot change it: `same-origin` is this app's own screens and `none` is the user typing the
 * address; `same-site` is a sibling subdomain (every app shares the session cookie) and `cross-site` is any other page.
 * A request without the header (the AI service and other calls between servers, curl, the e2e request client) is not a
 * browser page, so it is not judged here. Only POST, PUT, PATCH and DELETE are checked.
 */
export function isCrossSiteWrite(method: string, secFetchSite: string | string[] | undefined) {
  if (!WRITE_METHODS.has(method.toUpperCase()) || secFetchSite === undefined) return false;
  return secFetchSite !== 'same-origin' && secFetchSite !== 'none';
}

/**
 * The session check from AUTH_INTERNAL_URL (compose sets http://shared-auth-api:3110).
 * It first refuses a write that a browser sent from another origin (`isCrossSiteWrite`). Unset: the API starts without a sign-in only in explicit local mode (NODE_ENV=development or test, or
 * AUTH_DISABLED=1) and logs one warning; any other value, including unset or a typo, refuses to start (#667).
 */
export function sharedAuth(
  env: Record<string, string | undefined> = process.env,
  warn: (message: string) => void = console.warn,
) {
  const authUrl = env['AUTH_INTERNAL_URL'];
  if (authUrl) {
    const session = createAuthMiddleware({ authUrl, app: APP_NAME, userLimit: USER_LIMIT, onLimit: ({ userId, count }) => console.warn(JSON.stringify({ level: 'warn', event: 'user_rate_limited', userId, count })) });
    // The write check runs first, so a forged cross-site write never reaches the session lookup (#1455).
    return (req: WriteRequest, res: WriteResponse, next: () => void) =>
      isCrossSiteWrite(req.method, req.headers['sec-fetch-site'])
        ? void res.status(403).json({ error: CROSS_SITE_WRITE_MESSAGE })
        : session(req, res, next);
  }
  const local = env['NODE_ENV'] === 'development' || env['NODE_ENV'] === 'test' || env['AUTH_DISABLED'] === '1';
  if (!local)
    throw new Error(
      'AUTH_INTERNAL_URL is required (the shared sign-in service). For local development set NODE_ENV=development or AUTH_DISABLED=1',
    );
  warn('WARNING: AUTH_INTERNAL_URL is not set, so the API runs WITHOUT sign-in (local development only)');
  return undefined;
}

/**
 * The address the API listens on (#866): `HOST` if set; otherwise all interfaces when the sign-in is on and only
 * 127.0.0.1 when it is off, so a local run without sign-in is not open to the network.
 *
 *   const auth = sharedAuth();
 *   const host = listenHost(auth !== undefined);   // server.ts
 */
export function listenHost(authEnabled: boolean, env: Record<string, string | undefined> = process.env) {
  if (env['HOST']) return env['HOST'];
  return authEnabled ? '0.0.0.0' : '127.0.0.1';
}
