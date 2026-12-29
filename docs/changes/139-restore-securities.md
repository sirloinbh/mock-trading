# #139 Let restore work when the price job has already stored securities

## Why

A restore was refused when any backed-up table had a row, and that included the shared `securities` table. The price job fills that table by itself on a new install, so after its first run every restore answered "some trading data is already stored here". The export also wrote the whole catalogue, several megabytes for no benefit.

## Changes

- `backend/src/backup.ts`, export: only the securities that holdings, orders, positions and picks use.
- `backend/src/backup.ts`, restore: `securities` is no longer part of the empty check. Each security the rows use is found by currency and symbol, a missing one is added under a new id, and `security_id` in the restored rows is changed to the id of this database. A file whose rows use a security it does not contain is refused with a 400.
- `backend/test/backup.integration.test.ts`: a restore into a database whose securities have other ids, with a new file and with an older full-catalogue file; a security that is missing; a file without its security.
- `docs/backup-restore.md`: the rule.

## Decision

`BACKUP_FORMAT` stays 1: the file has the same shape with fewer rows. A security that already exists keeps its own name and dates, because the price job's data is newer than the file. The unused part of an older full catalogue is not restored; the price job brings it back.

## Check

ESLint and typecheck ran locally. The tests need a database and ran in CI.
