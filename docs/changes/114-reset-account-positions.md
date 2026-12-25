# #114 Close or skip positions of reset accounts in day-trade and long-hold jobs

## Why

Resetting an account only set `closed_at` and opened a new one. Open positions of the old account stayed open, and the day-trade and long-hold jobs never looked at the account. `sellPosition` refuses a closed account, so a day trade failed every minute and a long hold asked "keep or sell?" every morning (with a KakaoTalk message) with no way to answer.

## Changes

| File                                                                                                                    | Change                                                                                                                                                                                        |
| ----------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `backend/src/mock/accounts.ts`                                                                                          | Reset locks the open account row and refuses with a 409 ("Sell the open position before resetting this account") while it has an open position. The lock puts it in line with a buy or a sale |
| `backend/src/mock/day-trade.ts`                                                                                         | The carry-over update and the list of day trades to price only read positions of an open account                                                                                              |
| `backend/src/mock/long-hold.ts`                                                                                         | The morning question is only inserted for positions of an open account                                                                                                                        |
| `backend/test/mock-accounts.integration.test.ts`, `mock-long-hold.integration.test.ts`, `day-trade.integration.test.ts` | Reset is refused with an open position and works after it closes; a long hold of a closed account gets no question; a day trade of a closed account is not priced or sold                     |

## Decision

The issue offered refusing the reset or closing the positions. A position can only be closed with a sell order (`mock_positions_closed_check`), which needs a live bid, so the reset refuses instead and says what to do. The job filters are the second guard the issue asked for, and they also hide positions already orphaned by earlier resets.

## Check

`npm run check` and CI. The new tests need `TEST_DATABASE_URL`; they are skipped without it.
