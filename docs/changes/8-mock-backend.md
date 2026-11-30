# #8 Copy the mock trading and KIS price backend

## Why

Mock trading moves out of money-ledger into this app (#7). This card copies the backend as it is on money-ledger `main` (9ba51c7): the mock accounts, orders, positions, holdings, snapshots and quotes, the KIS client and its fake, and the price pipeline the mock flow depends on. The screens (#11), picks, news and benchmark (#9), Kakao (#10), the data copy (#12) and the deploy (#13) are other cards.

## Changes

| File                                                       | Change                                                                                                                                                                                                                                                              |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `backend/src/mock/*.ts`                                    | Copied: accounts, orders, holdings, positions, snapshots, quotes, day trade and long hold. Only the import of `MAX_WON` and the date schema changed (see `money.ts`)                                                                                                |
| `backend/src/prices/*.ts`                                  | Copied: KIS client and fake, KRX listing and holiday calendar, daily fetch with its schedule and queue, the stores, `sources`, `dates`, `fake`, `krx`, `tiingo`, `koreaexim`, `zip`, and the `/api/prices` security search and quote router                         |
| `backend/src/prices/store.ts`                              | The tracked US securities no longer include "linked to a portfolio asset" (this app has no portfolio tables). Opened US securities and the ones the open mock account holds are still tracked                                                                       |
| `backend/src/money.ts`, `backend/src/db.ts`                | `won()` and `inTransaction` copied. `MAX_WON` (₩1 trillion) and the `dateInput` zod schema are copied from money-ledger `shared/contract.ts`, because this app has no `shared/contract.ts` (`features.contract` is off). #11 may want them shared with the frontend |
| `backend/src/runtime.ts`                                   | Copied: the job runner start, retry and shutdown wrapper that `server.ts` uses                                                                                                                                                                                      |
| `backend/src/standard/jobs.ts`                             | Copied unchanged from money-ledger. It is a centrally managed file that this app does not receive yet, because `features.jobs` is `false` in the registry. See "Check" below                                                                                        |
| `backend/src/app.ts`                                       | Mounts `/api/mock/...` and `/api/prices/...` behind the shared sign-in. Options for `jobsStatus`, `today`, `now`, `prices`, `priceLog` and `kis`. `GET /api/jobs/status` is registered when the server passes a handler                                             |
| `backend/src/routes/shared.ts`                             | Also re-exports `serviceDate`                                                                                                                                                                                                                                       |
| `backend/src/server.ts`                                    | Starts the jobs after the API listens: daily price fetch (with the open-account snapshot), day-trade sell queue, long-hold queue and KRX holiday queue. The Kakao notify hooks are not wired (`onSold` and `onOpened` stay optional, for #10)                       |
| `backend/src/openapi.ts`, `docs/openapi.json`              | Entries for the mock routes, `/api/prices/securities` and `GET /api/jobs/status`. Guarded routes list 503 as in money-ledger. `docs/openapi.json` regenerated with `npm run openapi`                                                                                |
| `database/migrations/003_prices.sql`                       | `securities`, `security_prices`, `fx_rates`, `price_fetch_state`, `price_api_calls`, `krx_market_days`, `krx_holidays` (with the three seeded closing days), `krx_holiday_sync`                                                                                     |
| `database/migrations/004_mock_trading.sql`                 | `mock_accounts`, `mock_cash_flows`, `mock_holdings`, `mock_orders`, `mock_positions`, `mock_position_questions`, `mock_snapshots`                                                                                                                                   |
| `backend/package.json`, `package-lock.json`                | Adds `pg-boss` 12.38.0 (exact, `--ignore-scripts`), the version money-ledger uses. It is not in the shared versions of `.standards/`                                                                                                                                |
| `.env.example`                                             | Adds the key names `KRX_API_KEY`, `TIINGO_API_KEY`, `KOREAEXIM_API_KEY`, `KIS_APP_KEY`, `KIS_APP_SECRET`, `PRICE_SOURCE`, `PRICE_JOBS`, `JOBS_MODE` (no values)                                                                                                     |
| `backend/test/*`                                           | The money-ledger tests for the copied code, listed under Tests                                                                                                                                                                                                      |
| `backend/test/test-database.ts`, `backend/test/helpers.ts` | Each DB test file creates an empty database of its own (`CREATE DATABASE`, then every migration) and drops it at the end. Nothing connects to the `TEST_DATABASE_URL` database itself, and no template is cloned                                                    |
| `backend/test/openapi.test.ts`                             | Walks the mounted routers like money-ledger does, so every mock route must have an operation, and checks 401, 429 and 503 on guarded routes                                                                                                                         |

### Migrations

The tables are the final state of money-ledger migrations 005, 009, 012, 015, 018, 023, 024, 030, 041, 042, 046, 047 and 052, with the same table and column names, types, constraints, indexes and foreign keys. I checked this by applying money-ledger's migrations to a throwaway Postgres 17, dumping the 15 tables with `pg_dump --schema-only`, applying 001 to 004 of this repo to a second database, and comparing the two dumps statement by statement: they are identical. Both files can be run again.

Nothing was dropped: none of these tables had a column or foreign key that points at a ledger or portfolio table (the pointers go the other way, from `portfolio_assets` to `securities`). Left out of the final state, as history that a new database does not need: the backfill `UPDATE`s of migrations 012 and 024 for rows saved before those migrations. `mock_positions_exit_check` stays `NOT VALID`, as in money-ledger, so the data copy (#12) can bring older closed positions.

### What of `prices/` is included

The mock flow trades Korean and US securities (a US order is converted at the USD rate), so the whole price pipeline is included: KRX listing, KIS live prices and the holiday calendar, Tiingo (US closes and the ticker list), Korea Eximbank (USD rate), the fake sources, the schedule and queue, the stores and the security search router.

Left out: `ecos.ts` and `benchmark-sources.ts` (the Bank of Korea base rate, used only by benchmark, card #9). Also not copied: the asset valuation and `portfolio_assets` paths of money-ledger (`portfolio/*`), and the `/api/mock/accounts/:accountId/return` route (benchmark, #9).

### Differences from money-ledger that the tests showed

- A validation 400 here also lists `fields` (the scaffold uses `createErrorHandler({ fields: true })`). The `error` message is the same. The copied tests compare the message only.
- `GET /api/health` is let through by the real sign-in and answers `{ "status": "ok" }`, so the copied runtime test checks the sign-in on `/api/me` and the mock routes instead.

## Check

- `backend/src/standard/jobs.ts` is a managed file that the sync adds when `features.jobs` is `true` for this app in `registry/projects.json` of project-standards. It is copied byte for byte so the jobs can run now; the registry change is a central card. Until then `.standards/manifest.json` does not list it.
- Kakao: `dayTradeQueue(..., { onSold })` and `longHoldQueue(..., onOpened)` keep their optional hooks and are called without them.

## Tests

- Backend, with a local Postgres 17: 196 tests, 196 pass (`npm run test -w backend`). Without `TEST_DATABASE_URL` the DB tests are skipped.
- Copied test files: `kis`, `krx-calendar` (unit and DB), `day-trade` (unit and DB), `mock-accounts` (unit and DB), `mock-orders` (unit and DB), `mock-positions`, `mock-long-hold`, `mock-journal`, `mock-quotes`, `prices` (unit and DB), `jobs` (real pg-boss on the test database) and `runtime`. Left out: the migration upgrade-path tests of money-ledger (`012` and `024` backfills) and the portfolio-totals check.
- `npm run check`, `npm run knip` (exit 0) and `npm run standards:check` pass.
- A local start with `PRICE_SOURCE=fake` and `AUTH_DISABLED=1`: `/api/health`, opening a mock account, `/api/prices/securities`, `/api/jobs/status` answer, and the first price fetch and the holiday sync run.
- e2e was not run here.
