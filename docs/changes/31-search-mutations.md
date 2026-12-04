# #31 Move the security search and detail onto the query layer

## Why

`security-search.tsx` kept a hand-written `{ state: 'loading' | 'error' | 'done' }` union and an "only the latest search may change the list" counter, and loaded the detail with a manual effect and flags. `mock-account.tsx` kept its post-reload focus rule as a ref and an effect.

## Changes

| File                                 | Change                                                                                                                                                                                                                                                                                                                              |
| ------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `frontend/src/security-search.tsx`   | The search is a query keyed by the submitted text (a stale answer can never replace the latest); the notice and the list derive from the query; opening a security is a mutation (it is a POST that may fetch the quote and follow the security) whose result also goes into the `['security-detail', id]` cache and the result row |
| `frontend/src/use-refocus.ts` + test | The focus rule after a reload as a small hook                                                                                                                                                                                                                                                                                       |
| `frontend/src/mock-account.tsx`      | Uses it                                                                                                                                                                                                                                                                                                                             |

## Not changed

- The account form keeps its `busy` flag and `saving` ref: they cover the write and the reload that follows, which a mutation's `isPending` alone would end too early (the button would be pressable while the account reloads).
- There is no debounce: the search runs when the form is submitted, not while typing.
