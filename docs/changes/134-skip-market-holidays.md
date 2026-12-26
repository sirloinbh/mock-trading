# #134 Skip the daily pick and day-trade checks on market holidays

## Why

The scheduled pick ran on every weekday, so on a day the KRX is closed it would still pay for a Claude call and could buy at an old order book price ([#134](https://github.com/sirloinbh/mock-trading/issues/134)). The first affected days are 2026-12-31 and 2027-01-01. The day-trade check also skipped only weekends.

## Changes

- `backend/src/picks/jobs.ts`: the job asks `isBusinessDay` first. On a closed day it logs `pick_run` with `skipped_market_closed` and ends: no Claude call, no pick, no buy, no retry.
- `backend/src/mock/day-trade.ts`: the queue asks the same calendar.
- Tests for a weekday holiday in both jobs, against the database.

Chose to leave the manual run (`POST /api/picks/run`) without the check, because the owner starts it on purpose.

## Check

- Backend tests with a local PostgreSQL 17: 375 passed, 0 skipped. Frontend: 947 passed, 3 skipped.
- The `npm run check` steps, `standards:check` and `knip` pass (run side by side).
