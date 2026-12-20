# #104 Per-user settings and the first-run guide

- Issue: https://github.com/sirloinbh/mock-trading/issues/104 (central: sirloinbh/project-standards#1327, pilot study-log#735)
- Branch: `feat/104-user-settings`

## Changes

- `database/migrations/008_user_settings.sql`: the `user_settings` table (body of `USER_SETTINGS_SQL`) with forced row-level security on `app.user_id`. No backfill: a person who saved nothing reads the owner's defaults (Asia/Seoul, kg, KRW), so nothing changes for the owner. It only creates a table; no existing row changes.
- `backend/src/app.ts`: mounts `settingsHandlers(pool)` at `GET` and `PUT /api/settings`. `backend/src/openapi.ts` and `docs/openapi.json` describe both.
- `backend/src/backup.ts`: `user_settings` is in the backup file, so a restore keeps it.
- `frontend/src/first-run-guide.tsx`: until `saved` is true, shows the welcome screen, then a form for the time zone (the browser's is filled in) and the currency. The weight unit has no meaning here, so it keeps its default. "Skip for now" is remembered in this browser. A failed load never blocks the app. Wrapped around the workspace in `app.tsx`.
- Tests: `backend/test/user-settings.integration.test.ts` (defaults, per-person values, 400 on a bad value; needs the test DB), `frontend/src/first-run-guide.test.tsx`; `app.test.tsx` answers `/api/settings`.
- The synced `backend/src/standard/user-settings.ts` and `frontend/src/lib/user-settings.ts` come in with the sync merge (project-standards@f621911).

## Not done

- Empty states with a next step: the existing screens already explain what to do next.
- Nothing formats amounts or dates with these settings yet; the values are stored for the screens to adopt later.

## Rollback

Revert the PR. The table is unused by older code and can stay (`DROP TABLE user_settings` removes it).
