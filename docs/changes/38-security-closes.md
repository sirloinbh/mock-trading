# Daily close chart on a security's detail (#38)

## Why

A security's detail showed only the latest close, so a trader ordered without seeing the trend. `security_prices` keeps one close per day (no open, high or low, so no candlesticks).

## Changes

- `backend/src/prices/router.ts`: `GET /api/prices/securities/:id/closes?from=YYYY-MM-DD` returns the currency and the stored closes oldest first (the newest 600 at most; all of them without `from`). 400 for a bad date or id, 404 for an unknown security. Days without a close are absent; nothing is filled in. Registered in `backend/src/openapi.ts`; `docs/openapi.json` regenerated.
- `frontend/src/security-closes.tsx`: the section before the order form, with 1M, 3M (default) and 1Y chips, a loading, empty and error state with Try again, a note that gaps are not drawn, and a "View as table" fallback listing every stored day.
- `frontend/src/security-closes-chart.tsx`: the Recharts area, loaded on demand like the return chart (`lazyChart`, `ChartBoundary`), with a text alternative.
- Tests: `backend/test/prices.integration.test.ts` (order, `from`, 400 and 404), `security-closes.test.tsx`, `security-closes-chart.test.tsx`; `security-search.test.tsx` answers the new request with no closes.

## Not in this change

Brushing to zoom: the chips already cover the periods, and Recharts' brush is hard to use on a phone. Candlesticks need open, high and low, which the table does not store; no card is registered until someone wants them.

## Checks

- `npm run test -w frontend` (566 passed), `npm run lint`, `npm run typecheck`, `npm run openapi -w backend` (the spec test). The DB integration test runs in CI.
