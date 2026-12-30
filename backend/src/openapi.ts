// The API's operation table (project-standards #679). The document is built by the managed standard/openapi.ts
// from Zod schemas (z.toJSONSchema), so this file holds only what is specific to the app. `npm run openapi -w backend`
// writes docs/openapi.json; a test fails when it is out of date or when the table and the routes differ.
import { z } from 'zod/v4';

import * as benchmark from './benchmark.js';
import * as kakao from './kakao/router.js';
import * as accountsModule from './mock/accounts.js';
import * as longHold from './mock/long-hold.js';
import * as orders from './mock/orders.js';
import * as positions from './mock/positions.js';
import * as news from './news/router.js';
import * as picks from './picks/router.js';
import * as prices from './prices/router.js';
import { buildOpenApi, type Operation } from './standard/openapi.js';

const accounts = '/api/mock/accounts';

// #1327: per-user settings (backend/src/standard/user-settings.ts).
const settingsInput = z.object({
  timeZone: z.string(),
  weightUnit: z.enum(['kg', 'lb']),
  currency: z.string().regex(/^[A-Z]{3}$/),
});
const settingsResponse = z.object({ settings: settingsInput, saved: z.boolean() });

// Every registered route must appear here exactly once (checked in test/openapi.test.ts). Add a request schema with
// `body: ['CreateItem', createItemSchema]` or `query: querySchema`; guarded routes get 401, 413 and 429 by default.
const table: Record<string, Operation> = {
  'GET /api/health': {
    summary: 'Check the server and database connection',
    status: [200, 500],
    public: true,
  },
  'GET /api/me/summary': {
    summary: 'Count the signed-in user’s records for the account center',
    status: [200, 401, 503],
  },
  'GET /api/me': { summary: 'Show the signed-in user', status: [200] },
  'GET /api/settings': {
    summary: "Read the signed-in user's time zone and currency (saved: false until they save)",
    response: ['Settings', settingsResponse],
    status: [200],
  },
  'PUT /api/settings': {
    summary: "Save the signed-in user's time zone and currency",
    body: ['SettingsInput', settingsInput],
    response: ['Settings', settingsResponse],
    status: [200, 400],
  },
  'GET /api/backup': {
    summary: 'Download a JSON backup of the accounts, orders, positions, notes and picks',
    status: [200, 500],
  },
  'POST /api/backup/restore': {
    summary:
      'Restore a backup file into an empty database (409 when data exists or the file is from a newer version)',
    status: [200, 400, 409],
  },
  'GET /api/jobs/status': {
    summary: 'Get the background job queues, recent and failed jobs, and schedules',
    // 503 also when background jobs are off, still starting, or failed to start.
    status: [200],
  },
  [`GET ${accounts}/:accountId/orders`]: {
    summary: 'List the orders of a mock trading account, newest first, a page at a time',
    query: orders.historyQuery,
    status: [200, 400, 404],
  },
  [`GET ${accounts}/:accountId/orders/journal`]: {
    summary: 'List mock orders with their notes and the result so far, newest first (#293)',
    query: orders.journalQuery,
    status: [200, 400, 404],
  },
  [`PATCH ${accounts}/:accountId/orders/:id/notes`]: {
    summary: 'Write or change the note and the review note of a mock order (#293)',
    body: ['MockOrderNotesBody', orders.noteBody],
    status: [200, 400, 404],
  },
  [`GET ${accounts}/:accountId/orders/preview`]: {
    summary: 'Preview the fill of a mock order',
    query: orders.previewQuery,
    // 409: the account was already reset (closed).
    status: [200, 400, 404, 409],
  },
  [`POST ${accounts}/:accountId/orders`]: {
    summary:
      'Place a mock order; 201 for a new order, 200 when the same request key was already filled',
    body: ['MockOrderBody', orders.orderBody],
    status: [201, 400, 404, 409],
  },
  [`GET ${accounts}/:accountId/holdings`]: {
    summary: 'Get the holdings and the value of a mock trading account',
    status: [200, 400, 404],
  },
  [`GET ${accounts}/:accountId/snapshots`]: {
    summary: 'List the daily value snapshots of a mock trading account',
    status: [200, 400, 404],
  },
  'GET /api/mock/quotes/:securityId': {
    summary:
      'Get the live price and 10-level order book of an active Korean security (503 when live prices are not set up, 409 when the market is closed)',
    status: [200, 400, 404, 409, 429, 502, 503],
  },
  [`GET ${accounts}/:accountId/positions`]: {
    summary: 'List the open positions of a mock trading account and the latest closed ones',
    status: [200, 400, 404],
  },
  [`GET ${accounts}/:accountId/positions/preview`]: {
    summary:
      'Preview an all-in buy at the best ask (503 when live prices are not set up, 409 when the market is closed)',
    query: positions.previewQuery,
    status: [200, 400, 404, 409, 429, 502, 503],
  },
  [`POST ${accounts}/:accountId/positions`]: {
    summary:
      'Buy all-in at the best ask; 201 for a new position, 200 when the same request key was already filled',
    body: ['MockAllInBody', positions.buyBody],
    status: [200, 201, 400, 404, 409, 429, 502, 503],
  },
  'POST /api/mock/positions/:id/strategy': {
    summary:
      'Choose day trade or long hold for an open position that is still undecided (409 for a day trade when no price check is left that day)',
    body: ['MockStrategyBody', positions.strategyBody],
    status: [200, 400, 404, 409],
  },
  'POST /api/mock/positions/:id/sell': {
    summary:
      'Sell a whole open position of any strategy at the best bid (409 when already sold, the market is closed or there is no bid)',
    response: ['MockPosition', positions.positionResponse],
    status: [200, 400, 404, 409, 429, 502, 503],
  },
  [`GET ${accounts}/:accountId/next-day-questions`]: {
    summary: "List today's keep-or-sell questions of the long holds of a mock trading account",
    status: [200, 400, 404],
  },
  'POST /api/mock/positions/:id/next-day': {
    summary:
      "Answer this morning's keep-or-sell question of a long hold (409 when already answered or closed at 15:00)",
    body: ['MockNextDayBody', longHold.nextDayBody],
    status: [200, 400, 404, 409],
  },
  [`GET ${accounts}`]: { summary: 'List the mock trading accounts', status: [200] },
  [`POST ${accounts}`]: {
    summary: 'Open the mock trading account',
    body: ['MockAccountBody', accountsModule.accountBody],
    status: [201, 400, 409],
  },
  [`POST ${accounts}/:id/reset`]: {
    summary: 'Close a mock trading account and open a new one',
    body: ['MockAccountBody', accountsModule.accountBody],
    status: [200, 400, 404, 409],
  },
  [`GET ${accounts}/:accountId/return`]: {
    summary: 'Get the time-weighted return of a mock trading account for a period',
    query: benchmark.returnQuery,
    status: [200, 400, 404],
  },
  'GET /api/news': {
    summary: 'List the economy news headlines stored on a date (default today)',
    query: news.listQuery,
    status: [200, 400],
  },
  'POST /api/news/fetch': {
    summary: 'Fetch and store the economy news headlines now',
    // 503: no news source is configured.
    status: [200, 503],
  },
  'GET /api/kakao/status': { summary: 'Get whether KakaoTalk is connected', status: [200] },
  'POST /api/kakao/connect': {
    summary: 'Start the Kakao Login and get the URL to open',
    status: [200, 503],
  },
  'GET /api/kakao/callback': {
    summary: 'Finish the Kakao Login and send the browser back to Settings',
    query: kakao.callbackQuery,
    status: [302, 400],
  },
  'POST /api/kakao/test': {
    summary: 'Send a test message to my KakaoTalk',
    status: [200, 409, 502, 503],
  },
  'DELETE /api/kakao/connection': { summary: 'Disconnect KakaoTalk', status: [204] },
  'GET /api/picks': {
    summary:
      'Get the Claude pick of a date (default today), the news behind it and how the run stands',
    query: picks.dateQuery,
    status: [200, 400],
  },
  'POST /api/picks/run': {
    summary: 'Run the daily pick now: ask Claude, store the pick and place the all-in buy',
    // 503: no Claude client is configured.
    status: [200, 503],
  },
  'GET /api/prices/securities': {
    summary: 'Search the securities by name or symbol',
    query: prices.searchQuery,
    status: [200, 400],
  },
  'GET /api/prices/securities/:id': { summary: 'Get a security', status: [200, 400, 404] },
  'GET /api/prices/securities/:id/closes': {
    summary: 'List the stored daily closes of a security, oldest first',
    query: prices.closesQuery,
    status: [200, 400, 404],
  },
  'POST /api/prices/securities/:id/view': {
    summary: 'Open a security: fetch its latest prices and keep tracking it',
    status: [200, 400, 404],
  },
};

// The shared sign-in in front of every guarded route answers 503 when the sign-in service is down; the standard
// builder adds only 401 and 429 (and 413 with a body), so 503 is added here.
export const operations: Record<string, Operation> = Object.fromEntries(
  Object.entries(table).map(([route, op]) => [
    route,
    op.public ? op : { ...op, status: [...op.status, 503] },
  ]),
);

export const document = buildOpenApi({
  title: 'Mock Trading API',
  description: 'Dates are YYYY-MM-DD (Asia/Seoul). Every error answer is { error: message }.',
  errorDescription: 'A short message for the user',
  operations,
  statusText: {
    200: 'OK',
    201: 'Created',
    400: 'Invalid input',
    404: 'Not found',
    409: 'Duplicate or conflict',
    401: 'Sign-in required',
    413: 'Request body too large',
    500: 'Server error',
    503: 'Sign-in service unavailable (on /api/jobs/status also: background jobs not running)',
    429: 'Too many requests',
  },
});
