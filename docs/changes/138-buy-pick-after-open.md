# #138 Buy the daily pick after the 09:00 open

## Why

The 08:00 job picked and bought in one step, but the market opens at 09:00, so the buy could never fill ([#138](https://github.com/sirloinbh/mock-trading/issues/138)). Checked in production on 2026-12-28: KIS answered with an empty order book on all 4 attempts between 08:00 and 08:05 KST. The pick was stored and nothing bought it later.

## Changes

- `daily-pick` (08:00) only makes and stores the pick.
- New queue `daily-pick-buy`: every minute from 09:00 on trading days it buys today's pick while that has no order. The last try is at 15:20.
- The pick buy refuses to fill outside 09:00-15:30 KST, so a leftover order book cannot fill. This also applies to the manual run (`POST /api/picks/run`), which still picks at any time.
- A retry first looks for an order already placed for the pick and links it. Before, the position of that order made the retry skip, so the pick stayed "Not bought yet" and its KakaoTalk message was never sent.
- The pick card and the README name the buy time.

No migration.

## Decisions

- **Cutoff 15:20:** continuous trading ends then, and the day-trade check runs for the last time.
- A failed try is logged (`pick_buy_failed`) and the job completes, because the next minute tries again. Only a failed try at 15:20 fails the job, so there is one dead-letter row a day at most, not one a minute.
- If another position is open, the pick waits. It is bought if that position is sold before the cutoff.

## Check

- Tests use a fake clock and a KIS fake with no order book before 09:01: the pick stored at 08:00 is bought at 09:01 without a manual call, nothing is tried before 09:00, and only the 15:20 try can fail the job. A test in which the database refuses the first link shows one order, a set `order_id` and one message.
- Backend tests with a local PostgreSQL 17: 381 passed, 0 skipped. Frontend: 947 passed, 3 skipped.
- The `npm run check` steps, `standards:check` and `knip` pass (run side by side).
