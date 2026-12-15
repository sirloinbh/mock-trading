# #26 Stage 2: user_id and row-level security on the mock trading tables

- Issue: https://github.com/sirloinbh/mock-trading/issues/26 (epic sirloinbh/project-standards#1321)
- Branch: `feat/26-user-scope-tables`
- Held: do not merge until the user confirms (production data migration).

Builds on stage 1 (`app.user_id` set per request). Same shape as study-log#715.

## Changes

- `database/migrations/007_user_scope.sql`: nine tables of a person's data (`mock_accounts`, `mock_cash_flows`, `mock_holdings`, `mock_orders`, `mock_positions`, `mock_position_questions`, `mock_snapshots`, `daily_picks`, `audit_log`) get `user_id` (default: the connection's `app.user_id`, else `'local'`), the existing rows go to the owner (database setting `app.owner_id`; the file fails and changes nothing when rows exist and it is not set), `NOT NULL`, an index, `ENABLE` and `FORCE ROW LEVEL SECURITY`, and a policy on `app.user_id`. "One open account" is now per user. `daily_picks` keeps one pick per day (its `ON CONFLICT (pick_date)`), because the pick job runs for the owner only for now.
- Shared on purpose, no `user_id`: `securities`, prices, FX, KRX calendars, `base_rates`, `news_items`. Single-owner until stage 3: `kakao_connection`, `kakao_login_states`, `kakao_commands`.
- `backend/src/user-scope.ts`: `scopedPool(pool, fixedUserId)` runs every connection as one user; `dbIsolated` and `accessFromEnv` (the server refuses to start without `OWNER_USER_ID` while the database role skips row-level security); `userScope(authEnabled, access)` lets in only the owner while the role skips row-level security, and `/kakao` is always the owner's.
- `backend/src/server.ts`: the jobs, the Kakao connection and notices, the daily pick and the public Kakao skill have no signed-in user, so they run as the owner (`OWNER_USER_ID`; `local` without sign-in). `app.ts` gets `access` and `skillUserId`.
- `backend/src/backup.ts`: a restored file's rows belong to whoever restores it (`user_id` is set to the current user); the download is already the user's own rows through the policy.
- `compose.yaml`, `.env.example`: `OWNER_USER_ID`.
- Tests: `user-scope.integration.test.ts` (with a real non-superuser role, user B cannot see user A's account or its orders, may open its own account, and its backup holds only its rows; every table is shared on purpose or scoped with a forced policy), and unit tests for the fixed user, the owner gate and the start-up rule.

## Before the merge (user steps, in this order)

1. Back up the database (the in-app download at `GET /api/backup`, or `pg_dump`).
2. On the server: `ALTER DATABASE <db> SET app.owner_id = '<owner's shared-auth user id>'`.
3. In `/opt/mock-trading/.env`: `OWNER_USER_ID=<the same id>`. Without it the new API refuses to start and the deploy rolls back.

## Not done (stage 3)

- Multi-user jobs (price snapshots, daily pick, day trade, long hold, daily summary) and the Kakao connection, and the AI tools without a request user. Until then the database role should stay one that skips row-level security (the current compose user): only the owner reaches the API.

## Verification

- `tsc -p tsconfig.check.json`, eslint and prettier on the changed files: clean. `tsx --test test/user-scope.test.ts`: 9 pass. The integration tests need Postgres and run in CI (memory is tight on this machine).
