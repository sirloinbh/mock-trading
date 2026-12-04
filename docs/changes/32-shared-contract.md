# #32 Share the account amount and order rules between server and screens

## Why

The starting-amount, quantity and note limits were written twice: in the server's Zod schemas and in the forms' own checks (`parseAmount`, `parseQuantity`, `noteLimit`), and the repository had no `shared/` folder although AGENTS.project.md names `shared/contract.ts` as the source.

## Changes

| File                                                                       | Change                                                                                                                                  |
| -------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `shared/contract.ts` (+ copy `backend/src/contract.ts`)                    | `MAX_WON`, `startingAmount` and its messages, `startingAmountProblem`, `quantityPattern`, `quantityMax`, `quantityProblem`, `noteLimit` |
| `backend/src/mock/accounts.ts`, `orders.ts`, `money.ts`                    | The schemas are built from the constants; `money.ts` re-exports `MAX_WON`                                                               |
| `frontend/src/form-rules.ts` (new)                                         | `parseAmount` and `parseQuantity`, using the shared limits and messages                                                                 |
| `frontend/src/mock-account.tsx`, `mock-order.tsx`, `mock-journal.tsx`      | Use them; the local copies and the `noteLimit` export are gone                                                                          |
| `backend/test/shared-limits.test.ts`, `frontend/src/shared-limits.test.ts` | On each side of every limit the schema and the form give the same answer and text                                                       |

## Notes

The copy `backend/src/contract.ts` exists only because the backend build keeps `src/` as its root; `npm run contract:check` (part of `npm run check`) keeps it identical.
