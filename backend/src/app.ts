import { meHandler } from '@sirloinbh/auth-client';
import express from 'express';
import type { Pool } from 'pg';
import { types } from 'pg';

import { tools } from './ai-tools.js';
import { backupRouter } from './backup.js';
import { benchmarkRouter } from './benchmark.js';
import { kakaoRouter } from './kakao/router.js';
import type { KakaoService } from './kakao/service.js';
import { skillHandlers, type SkillOptions } from './kakao/skill.js';
import { readAccountId } from './mock/account-param.js';
import { mockAccountsRouter } from './mock/accounts.js';
import { mockHoldingsRouter } from './mock/holdings.js';
import { addNextDayRoute, mockQuestionsRouter } from './mock/long-hold.js';
import { mockOrdersRouter } from './mock/orders.js';
import { mockAccountPositionsRouter, mockPositionsRouter } from './mock/positions.js';
import { mockQuotesRouter } from './mock/quotes.js';
import { mockSnapshotsRouter } from './mock/snapshots.js';
import { type NewsLog, newsRouter, type NewsSource } from './news/index.js';
import { type PickDeps, picksRouter } from './picks/index.js';
import { type PriceLog, type PriceSources, pricesRouter } from './prices/index.js';
import type { KisSource } from './prices/kis.js';
import { registerHealthRoutes } from './routes/health.js';
import { createErrorHandler, notFound, requestLog, serviceDate } from './routes/shared.js';
import { setInt8Parser } from './standard/db.js';
import { registerMeSummary } from './standard/me-summary.js';
import { apiRateLimit } from './standard/rate-limit.js';
import { registerToolRoutes } from './standard/tools.js';
import { settingsHandlers } from './standard/user-settings.js';
import { type Access, requireOwner, scopedPool, toolsAsCaller, userScope } from './user-scope.js';

// BIGINT ids come back as numbers, and a value above 2^53 throws (ADR-0025, docs/conventions/pg-ids-and-rows.md in project-standards).
setInt8Parser(types);
// DATE columns stay `YYYY-MM-DD` strings instead of being shifted through JS Date.
types.setTypeParser(1082, (value) => value);

// Feature routes live in routes/<feature>.ts as register<Feature>Routes(app, pool) and are added
// here. Each new route also needs an entry in openapi.ts (`npm run openapi -w backend`).
type AppOptions = {
  // The shared sign-in session check. None by default: tests and local development run open.
  auth?: express.RequestHandler | undefined;
  // Read-only background job status (ADR-0018). Mounted after `auth`, so it needs the shared sign-in.
  jobsStatus?: express.RequestHandler;
  today?: () => string;
  now?: () => Date;
  // Price sources for immediate fetches (#51). None by default: tests and a server without keys fetch nothing.
  prices?: PriceSources | undefined;
  priceLog?: PriceLog;
  // #305 Live prices and the order book (KIS). None by default: /api/mock/quotes then answers 503.
  kis?: KisSource | undefined;
  // #306 Economy news source. None by default: the manual fetch then answers 503.
  news?: NewsSource | undefined;
  newsLog?: NewsLog;
  // #308 The daily pick's Claude client and buy. None by default: the manual run then answers 503.
  pick?: PickDeps | undefined;
  // #311 The KakaoTalk connection and the URL of the web app (for the login return and message links). None: no /api/kakao.
  kakao?: { service: KakaoService; appUrl?: string | undefined } | undefined;
  // #312 The public chatbot webhook at /kakao/skill (not under /api, so not behind the sign-in). With no config every
  // request is refused.
  kakaoSkill?: SkillOptions | undefined;
  /** Who may use the API while the database role skips row-level security (#26); none: everyone signed in. */
  access?: Access | undefined;
  /** The token shared-auth sends to read a user's summary (#1600); none: only the signed-in route exists. */
  meSummaryToken?: string | undefined;
  /** The user the public Kakao skill acts for (it has no sign-in): the owner's shared-auth id, or the local user. */
  skillUserId?: string | undefined;
  /** shared-ai's Ed25519 public key; the AI tools at /internal/tools are served only when it is set. */
  toolsPublicKey?: string | undefined;
};

export function createApp(basePool: Pool, options: AppOptions = {}) {
  // Every request's queries run as the signed-in user (#26); jobs started outside the app use the plain pool.
  const pool = scopedPool(basePool);
  const today = options.today ?? (() => serviceDate());
  const now = options.now ?? (() => new Date());
  const app = express();
  app.disable('x-powered-by');
  // First, so every request, a 401 from the sign-in included, gets a request ID and one log line (#552).
  app.use(requestLog);
  // Middleware order (#678): request log, rate limit, body parser, sign-in, routes, notFound, errorHandler.
  // The limit counts each client IP (trust proxy 1 + X-Forwarded-For from nginx), so it sits before any work.
  apiRateLimit(app);
  // #312 Public webhook: before the app-wide JSON parser, so nothing is parsed before the secret is checked.
  if (options.kakaoSkill)
    app.use(
      '/kakao/skill',
      ...skillHandlers(options.skillUserId ? scopedPool(basePool, options.skillUserId) : pool, {
        ...options.kakaoSkill,
        today,
        kis: options.kakaoSkill.kis ?? options.kis,
        now: options.kakaoSkill.now ?? now,
      }),
    );
  // The restore route parses its own, larger body after the sign-in (backup.ts).
  app.use(
    express.json({
      limit: '256kb',
      type: (req) =>
        req.url?.split('?')[0] !== '/api/backup/restore' &&
        /json/i.test(req.headers['content-type'] ?? ''),
    }),
  );
  // The shared sign-in (ADR-0015) guards every /api route except /api/health, before any route registers.
  if (options.auth) app.use('/api', options.auth);
  app.use('/api', userScope(options.auth !== undefined, options.access));
  app.get('/api/me', meHandler);
  // #1327, #104: per-user time zone and currency; `saved: false` tells the first-run guide to show.
  const settings = settingsHandlers(pool);
  app.get('/api/settings', settings.get);
  app.put('/api/settings', settings.put);
  // #1600: what the account center shows for "my apps": counts and last activity of the user's records, no content.
  registerMeSummary(app, {
    app: 'mock-trading',
    pool,
    tables: [
      ['mock_accounts', 'created_at'],
      ['mock_orders', 'created_at'],
      ['mock_positions', 'opened_at'],
      ['mock_snapshots', 'saved_at'],
      ['daily_picks', 'created_at'],
    ],
    serviceToken: options.meSummaryToken,
  });
  // A restore is an operation on the whole database, so it is the owner's alone.
  app.use('/api/backup/restore', requireOwner(options.access));
  app.use('/api/backup', backupRouter(pool, now));
  if (options.jobsStatus) app.get('/api/jobs/status', options.jobsStatus);
  registerHealthRoutes(app, pool);
  // #140 One KakaoTalk connection, the owner's.
  app.use('/api/kakao', requireOwner(options.access));
  if (options.kakao)
    app.use('/api/kakao', kakaoRouter(options.kakao.service, { appUrl: options.kakao.appUrl }));
  // Mock trading (#8). Specific paths first: each router matches its own sub-path of the account.
  app.param('accountId', readAccountId);
  app.use('/api/mock/accounts/:accountId/orders', mockOrdersRouter(pool, today));
  app.use('/api/mock/accounts/:accountId/holdings', mockHoldingsRouter(pool, today));
  app.use('/api/mock/accounts/:accountId/snapshots', mockSnapshotsRouter(pool));
  app.use('/api/mock/accounts/:accountId/return', benchmarkRouter(pool, today));
  app.use('/api/mock/accounts', mockAccountsRouter(pool));
  app.use('/api/mock/quotes', mockQuotesRouter(pool, options.kis));
  app.use(
    '/api/mock/accounts/:accountId/positions',
    mockAccountPositionsRouter(pool, today, options.kis),
  );
  app.use(
    '/api/mock/positions',
    mockPositionsRouter(pool, today, options.kis, now, (router) =>
      addNextDayRoute(router, pool, options.kis, now),
    ),
  );
  app.use('/api/mock/accounts/:accountId/next-day-questions', mockQuestionsRouter(pool, now));
  // Security search and quotes, which the mock screens use to pick a security (#51).
  app.use(
    '/api/prices',
    pricesRouter(pool, {
      sources: options.prices ?? {},
      today,
      now,
      log: options.priceLog ?? (() => undefined),
    }),
  );
  // Economy news and the daily Claude pick (#9).
  app.use(
    '/api/news',
    newsRouter(pool, {
      source: options.news,
      today,
      now,
      log: options.newsLog ?? (() => undefined),
    }),
  );
  app.use(
    '/api/picks',
    picksRouter(pool, { deps: options.pick, today, now, runGuard: requireOwner(options.access) }),
  );
  // The AI tools are called by shared-ai over the private network, outside /api and the sign-in (docs/ai-tools.md in
  // project-standards).
  registerToolRoutes(app, {
    app: 'mock-trading',
    // With the sign-in on, a tool call runs as the user its signed token names (#26).
    tools: options.auth ? toolsAsCaller(tools, options.access) : tools,
    pool,
    publicKey: options.toolsPublicKey,
    requireBinding: true,
  });
  app.use('/api', notFound);
  app.use(createErrorHandler({ fields: true })); // fields: a validation 400 also lists the invalid fields by path (#674)
  return app;
}
