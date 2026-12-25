# #117 Rename Money Ledger text in Kakao messages and drop dead budget alert

## Why

The KakaoTalk code was copied from money-ledger (#10) and kept that app's name and one of its features. Every message button said "Open Money Ledger", the test message said "Money Ledger test message", and the budget alert (a ledger feature) was dead code no event ever emitted.

## Changes

| File                                  | Change                                                                                                               |
| ------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `backend/src/kakao/messages.ts`       | Button "Open Mock Trading", test message "Mock Trading test message"; `BudgetAlert` and `budgetAlertMessage` removed |
| `backend/src/kakao/notifier.ts`       | The `budget-alert` event and its case removed                                                                        |
| `backend/src/kakao/daily-summary.ts`  | The schedule comment no longer mentions the ledger's net worth save                                                  |
| `backend/test/kakao-notifier.test.ts` | The budget-alert fixture removed; a test that the messages say Mock Trading                                          |

## Check

`npm run check` and CI.
