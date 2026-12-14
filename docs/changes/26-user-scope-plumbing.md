# #26 Stage 1: tell Postgres who is asking (user scope plumbing)

- Issue: https://github.com/sirloinbh/mock-trading/issues/26 (epic sirloinbh/project-standards#1321)
- Branch: `feat/26-user-scope-plumbing`

## Purpose

Every request's queries run on a connection whose `app.user_id` is the signed-in user. This is the base the row-level security policies of the next stage read. This stage changes no table and no query, so it is safe to deploy. It is the same plumbing as study-log#577 (project-standards `docs/user-data.md`).

## Changes

- `backend/src/user-scope.ts`: `userScope` (keeps `req.user.id` for the request; 401 with no user when the sign-in is on; the local user when it is off; `/api/health` passes) and `scopedPool` (sets `app.user_id` on every connection a request uses and resets it on release, destroying a connection that cannot be reset).
- `backend/src/app.ts`: routes get the scoped pool; `userScope` runs right after the sign-in. Jobs started in `server.ts` and the public Kakao skill webhook (not under `/api`) keep the plain pool.
- `backend/test/user-scope.test.ts`: five tests with a fake pool.

## Next stages (same issue, held for the user's merge confirmation)

1. Migration for the plain tables: `user_id`, owner backfill, indexes, row-level security, cross-user tests, scoping `GET /api/backup` and restore (project-standards#1631).
2. Single-row tables, background jobs, the Kakao skill and the AI tools.

## Verification

- The test file and `user-scope.ts` are the ones merged-reviewed for study-log#577; only `app.ts` differs here. Lint, typecheck and the full suite run in CI (memory is tight on this machine).
