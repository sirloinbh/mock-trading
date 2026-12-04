# #29 In-app backup and restore

## Changes

- `backend/src/backup.ts`: `GET /api/backup` (one JSON file of the backed-up tables, read in one repeatable-read snapshot) and `POST /api/backup/restore` (own 30 MB body parser, after the sign-in; the app-wide 256 KB parser skips that path).
- Every public table is in `BACKUP_TABLES` or `EXCLUDED_TABLES`; a table in neither makes the download fail with its name.
- A restore runs in one transaction under an exclusive lock: refuses a file from a newer migration (409), a database that already has trading data (409) and a file the tables reject (400); fills identity columns with `OVERRIDING SYSTEM VALUE` and moves the counters past the restored ids.
- Settings has the shared backup section with Download and Restore; after a restore every query reloads.
- `docs/openapi.json` and the OpenAPI table list the two routes.

## Tests

`backup.integration.test.ts` (real Postgres): table-list guard, round trip with identical rows per table (and an identical second export), continued ids, and the three refusals. `backup-settings.test.tsx` for the screen.

## Not done

Securities are part of the file and the restore needs them empty too, so a restore targets a fresh install; merging into a database that already has prices is out of scope.
