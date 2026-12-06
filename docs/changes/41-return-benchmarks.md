# Return trend and benchmark comparison share one period, with bars (#41)

## Why

The return trend drew only the account's line, and the benchmark comparison was a separate table with its own period buttons, so "did I beat the bank rate" took two cards and mental arithmetic.

## Changes

- `frontend/src/return-period.ts` (new): one period choice (1M, 3M, All) kept in the address (`?period=3m`; 1M is the default and is left out). Both cards read it, so choosing it in one moves the other; a reload keeps it and a link shares it.
- `frontend/src/mock-returns.tsx`, `return-comparison.tsx`: the period buttons are the design system's `SegmentedControl` on the shared choice. Each card still asks the server once for a period.
- `frontend/src/return-comparison.tsx`: bars under the figures set the account's return against each benchmark from one zero line. Each bar has its name and value written next to it (direct labels, no legend); the account and the benchmarks use different chart tokens. The bars are one image for screen readers: "your trades +17.81%; the best benchmark is … at +4.02%". A benchmark with no rate yet has no bar. The table stays as the accessible alternative.
- `frontend/src/test/setup.ts`: the address is reset after each test.
- Tests: period default, sharing and the address, the bars and their text alternative.

## Not in this change

Brushing to zoom the line chart (the periods cover it; see #38). The two cards are still two cards: they share the period but not one frame.

## Checks

- `npm run test -w frontend` (576 passed), `npm run lint`, `npm run typecheck`, prettier.
