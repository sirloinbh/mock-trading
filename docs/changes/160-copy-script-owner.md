# #160 Make the money-ledger copy script load rows as the owner

## Why

`scripts/copy-from-money-ledger.sh` loaded rows without `app.user_id`. Since migration 007 such rows go to `'local'`, not to the owner. The #12 record still said to run the script again before the cutover, which would also have replaced every trade made in this app.

## Changes

- The script takes the owner from `OWNER_USER_ID` (the environment, or the server `.env`) and stops before the dump when it is empty.
- It sets `app.user_id` for the load, and checks every loaded row at the end. One row of somebody else undoes the whole copy (it is one transaction).
- It refuses a database that already has mock orders.
- [#12](12-money-ledger-data-copy.md) no longer says to run the copy again; it says not to.

## Decisions

- The script is not deleted yet: money-ledger#383, #384 and #385 are still open (checked on 2026-12-30). It goes after money-ledger#385.

## Check

Dry run on two throwaway local PostgreSQL 17 databases (a source at migration 006, a target at the newest one), with `docker compose exec` replaced by a stub that ran the same commands locally:

| Case                         | Result                                                                   |
| ---------------------------- | ------------------------------------------------------------------------ |
| `OWNER_USER_ID` empty        | Exit 1, nothing copied                                                   |
| Owner set, empty target      | Copied; accounts, orders, holdings and snapshots all have the owner's id |
| Run again on the same target | Refused, the order is still there                                        |
| A source row of another user | Rolled back, no account in the target                                    |

It was not run on the server.
