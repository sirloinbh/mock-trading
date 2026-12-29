# #159 Make silent job failures reach the log and the daily error report

## Why

The daily report counts log lines with `"level":"error"`. A queued long-hold sale swallowed every error without a line, and the price, base-rate and day-trade failures had no level, so an expired live-price key could leave positions unsold while the report said `errors=0`.

## Changes

| Event                                                                                                            | Level                                                                                                            |
| ---------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `long_hold_sell_failed` (new): a queued sale failed for another reason than a closed market or an empty bid side | `warn` each minute with the position and reason; `error` for a database error or a bug, which also fails the job |
| `long_hold_sale_expired` (new): the queued sale never filled                                                     | `error`, plus a KakaoTalk message to the owner                                                                   |
| `day_trade_failed`                                                                                               | `warn` the first minute, `error` when the same position fails again in the next run                              |
| `price_fetch_failed`, `price_state_error`, `benchmark_fetch_failed`                                              | `warn`, and `error` from the last hourly try (18:00 in Seoul) on                                                 |
| `price_after_fetch_error`                                                                                        | `error`: a daily value that was not saved is not tried again once the fetch is done                              |

- An unknown US ticker (`result: not_found`) stays a `warn`: it is not an outage.
- An unexpected error in one queued sale no longer hides the others: the tick finishes, sends its messages, and then fails the job.
- When the sale is tried right after the answer and fails, the answer is saved and the sale stays queued, so the answer itself does not fail.

## Check

`kakao-notifier.test.ts`, `prices.test.ts`, ESLint and typecheck ran locally. The integration tests need a database and ran in CI.
