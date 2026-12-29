# #115 Let restore work after first-run settings are saved and with older backups

## Why

#104 added `user_settings` to `BACKUP_TABLES` without adjusting the two checks that run over every table. After the first-run guide saved settings, a restore was refused with "Restore needs an empty database" although no trading data existed. A backup made before #104 had no `user_settings` list and was rejected with 400.

## Changes

| File                                      | Change                                                                                                                                                            |
| ----------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `backend/src/backup.ts`                   | New `SETTINGS_TABLES` (`user_settings`): skipped by the empty check, optional in the file schema (`default([])`), restored with `ON CONFLICT (user_id) DO UPDATE` |
| `backend/test/backup.integration.test.ts` | Restore after `PUT /api/settings` and of a file without `user_settings`; a file with settings replaces the saved row                                              |
| `docs/backup-restore.md`                  | One sentence on the rule                                                                                                                                          |

## Decision

`BACKUP_FORMAT` stays 1: the issue allowed either an optional list or a format bump, and the optional list keeps old and new files working with no version branching.

## Check

`npm run check` and CI. The new test needs `TEST_DATABASE_URL`.
