# #26 Stage 3: AI tools run as a user, two-user test for the account routes

- Issue: https://github.com/sirloinbh/mock-trading/issues/26 (epic sirloinbh/project-standards#1321)
- Branch: `feat/26-user-scope-tools`

## Purpose

After stage 2 the AI tools ran without a user, so the database role had to keep skipping row-level security. This stage gives each tool call the user its signed token names, and adds a two-user test for every route under an account. Same pattern as plan-routine#399 and study-log#716.

## Changes

- `backend/src/user-scope.ts`: `runAsUser` and `toolsAsCaller` (a read tool runs inside `runAsUser`; a write tool sets `app.user_id` on its transaction; `caller.owner` is the shared-auth user id).
- `backend/src/app.ts`: with the sign-in on, the AI tools are wrapped with `toolsAsCaller`.
- `backend/test/user-scope.test.ts`: a unit test for the wrapper.
- `backend/test/user-scope.integration.test.ts`: on a real non-superuser role, user A opens an account and places an order; user B gets 404 on the orders, journal, preview, order, notes, holdings, snapshots, return, positions and reset routes of A's account, its own lists hold nothing of A's, and shared price data stays open. A still reads its journal and holdings.
- No migration and no data change.

## Not done

- The non-owner database role and the `DATABASE_URL` switch: user step.
- Multi-user jobs (price snapshots, daily pick, day trade, long hold, daily summary) and the Kakao connection stay the owner's; `daily_picks` keeps one pick per day. They need their own design (who gets a pick) before the apps open to more users (project-standards#1319).
- Per-user restore: waits for the shared template of project-standards#1631; the restore already assigns rows to whoever restores.

## Verification

- Local Postgres 17: `test/user-scope.test.ts` and `test/user-scope.integration.test.ts`: 14 pass.
- `tsc -p tsconfig.check.json`, eslint (`--max-warnings 0`), prettier: clean. CI runs the full suite.
