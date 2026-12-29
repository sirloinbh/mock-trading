# #132 Pace the KIS holiday calendar sync

## Why

The first production runs of the `krx-holidays` job (2026-12-26) failed after about 0.4 seconds with "KIS says too many requests": the sync asked for one calendar page after another with no pause ([#132](https://github.com/sirloinbh/mock-trading/issues/132)). The job is not retried until 06:00 the next day, so it would have failed the same way every day.

## Changes

- `backend/src/prices/krx-calendar.ts`: `readCalendar` reads the pages with a 1.1 second pause between calls. A page refused for its rate is asked again after 5 seconds, at most 3 times. Any other error still ends the sync at once and changes nothing.
- `backend/test/krx-calendar.test.ts`: tests for the pause, the retry and giving up. The database tests run the sync without real pauses.

## Check

- Live KIS key, from the production container: two pages in a row with the 1.1 second pause were accepted, 24 days each. A full sync is about 16 pages; it is checked after the deploy.
- KIS also answers 403 when a new token is asked for too soon after the last one (seen right after a restart). This change does not retry that case.
- `npm run check` steps, `standards:check` and `knip` pass (run side by side). Frontend 947 passed, 3 skipped; backend 166 passed, 30 skipped. The database tests, with the changed `krx-calendar.integration.test.ts`, are skipped locally (no test database) and run in CI.
