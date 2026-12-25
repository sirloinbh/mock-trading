# #113 Stop close-price sells from orphaning open all-in positions

## Why

An all-in buy adds its shares to `mock_holdings` and opens a `mock_positions` row, but the close-price order form sold from `mock_holdings` without looking at positions. Selling those shares by hand left the position open with no shares behind it. `sellPosition` then answered 409 forever, the daily pick skipped every day (`skipped_open_position`), long-hold questions repeated every morning, and day-trade sells failed every minute.

## Changes

| File                                              | Change                                                                                                                                                                                                                                                                                                                                                                                                              |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `backend/src/mock/pricing.ts`                     | `quote` also reads `reserved`, the sum of open position quantities for the account and security. `problemOf` refuses a sell when the quantity is more than `held - reserved` with "These shares belong to an open position. Sell the position instead". The preview and the order both use `problemOf`, so the screen shows the reason before the order and the order is refused with a 409 inside the account lock |
| `backend/test/mock-positions.integration.test.ts` | New test: an all-in buy, then close-price sells of those shares are refused (order and preview) and change nothing; shares bought separately can still be sold; the position still closes through `sellPosition`                                                                                                                                                                                                    |

## Decision

The issue offered two fixes: refuse, or close the affected positions in the same transaction. Refusing keeps one place (`sellPosition`) that closes a position, with its exit reason, bid price and tax, so the position history stays truthful.

## Check

`npm run check` and CI. The new test needs `TEST_DATABASE_URL`; it is skipped without it.
