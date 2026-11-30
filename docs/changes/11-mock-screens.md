# #11 Copy the mock trading screens, dashboard and e2e

## Why

Mock trading moves out of money-ledger into this app (#7). The screens must behave as on money-ledger `origin/main` (copied from main, not from the removal draft of money-ledger#383), so the feature is never missing. The backend (#8, #9, #10) is already here.

## Changes

| File                                                                                                                                                                      | Change                                                                                                                                                                                                                       |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `frontend/src/mock-*.tsx`, `mock-query.ts`, `daily-pick.tsx`, `return-comparison.tsx`, `security-search.tsx`, `kakao-settings.tsx` and their tests                        | Copied unchanged, except `daily-pick.tsx`: its title is an `h2` (was `h3`), because the page goes from `h1` straight to its sections and axe reported "Heading order invalid"                                                |
| `frontend/src/mock-trading.tsx`                                                                                                                                           | Copied unchanged: the Mock trading page (daily pick, account, keep or sell, positions, security search with orders). Return chart, comparison, journal and history are inside the account section, as before                 |
| `frontend/src/page.tsx`, `query-reads.ts`, `quote-format.ts`, `chart-boundary(.test).tsx`, `lazy-chart(.test).ts`, `test/query.tsx`, `test/live.ts`, `test/unexpected.ts` | Copied helpers the screens import; `quote-format.ts` loses `securityText` (only the unused picker used it)                                                                                                                   |
| `frontend/src/format.ts`, `format.test.ts`                                                                                                                                | Trimmed from money-ledger: `formatWon` now calls the shared `formatCurrency`; `realDate` is written out (no `shared/contract.ts` here, same rule as `dateInput` in `backend/src/money.ts`); `wonFromDigits` dropped (unused) |
| `frontend/src/test/setup.ts`                                                                                                                                              | Empties the query cache after each test, as in money-ledger                                                                                                                                                                  |
| `frontend/src/dashboard.tsx`, `dashboard.test.tsx`                                                                                                                        | Overview page with the mock card only (ledger, net worth, reports and week views stay in money-ledger); card code and its tests copied                                                                                       |
| `frontend/src/settings.tsx`                                                                                                                                               | New Settings page holding the Kakao card; the Kakao login returns to `/settings?kakao=...`                                                                                                                                   |
| `frontend/src/app.tsx`, `app.test.tsx`                                                                                                                                    | Menu: Overview (`/`), Mock trading (`/mock-trading`), Settings (`/settings`); app shell and sign-in unchanged                                                                                                                |
| `frontend/package.json`, `package-lock.json`                                                                                                                              | `recharts` 3.10.1 (exact, the money-ledger version) for the return chart                                                                                                                                                     |
| `e2e/mock-trading.spec.ts`, `e2e/overview.spec.ts`                                                                                                                        | Mock flow without prices (open account, Overview card, Kakao card, axe, 360px) and the Overview page                                                                                                                         |

Left out: `security-picker.tsx` (money-ledger does not import it anywhere, so knip would fail), the ledger/net worth/reports dashboard cards, backup settings. No visual tests (`features.e2eVisual` is off). money-ledger had no mock e2e spec, so the e2e is new.

The Playwright config is managed and starts the e2e API without `PRICE_SOURCE=fake`, so the e2e does not place orders; ordering is covered by the unit tests and the backend tests.

## Tests

- `npm run check`: frontend 505 passed, 3 skipped; backend 337 passed (local Postgres 17).
- `npm run test:e2e`: 4 passed, also on a second run against the same database.
- `npm run knip` and `npm run standards:check` pass.
