# #1600 Standard `GET /api/me/summary` for the account center

- Issue: https://github.com/sirloinbh/project-standards/issues/1600 (epic #1588)
- Delivered with the sync PR that brings `backend/src/standard/me-summary.ts`.

## Changes

- `backend/src/app.ts`: `registerMeSummary` counts `mock_accounts`, `mock_orders`, `mock_positions`, `mock_snapshots` and `daily_picks` for the signed-in user (numbers and times, never a row) and serves `GET /internal/users/:userId/summary` to shared-auth when `ME_SUMMARY_TOKEN` is set.
- `backend/src/server.ts`, `compose.yaml`, `.env.example`: pass `ME_SUMMARY_TOKEN` (empty by default).
- `backend/src/openapi.ts`, `docs/openapi.json`: the new operation.
- `backend/test/me-summary.integration.test.ts`: with a role that row-level security applies to, user B's summary counts none of user A's rows, the answer holds no row content, no session is 401, and the service route needs the token.

## User step (not done here)

- `ME_SUMMARY_TOKEN`: one random value in SSM and the server `.env`, and the same value in shared-auth's config (#1601). Without it only the signed-in route exists.

## Verification

- `tsc -p tsconfig.check.json`, eslint and prettier on the changed files; the integration test runs in CI.
