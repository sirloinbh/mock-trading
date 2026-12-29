# #150 Use the shared createQueryClient in app.tsx

## Why

The app made its own `QueryClient` with the library defaults, so a 4xx answer (a closed market, a rate limit) was retried three times before its reason showed, and every read loaded again each time the window got focus. The screen tests already ran with the shared settings.

## Changes

- `frontend/src/app.tsx`: `createQueryClient()` from `lib/query`. A read is retried once and only after a network error, a timeout or a 5xx, and its data counts as fresh for 30 seconds.
- `frontend/src/mock-order-book.tsx`: `staleTime: 0`, so opening the order book always reads the live prices.
- `frontend/src/app-retry.test.tsx`: a 409 shows at once and is asked for only once.

Every write in the app already invalidates the reads it changes, so the 30 seconds do not hide a saved change.

## Check

The new test, the order book and app test files, ESLint and typecheck ran locally; CI runs the full check. The layout did not change, so there was no separate look in a browser.
