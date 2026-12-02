# #43 Pin the date in the chart-error test

## Why

`mock-returns-chart-error.test.tsx` used a snapshot dated 2026-11-09 and the screen's default 1-month window from today. Once real time moves past the window the snapshot is outside it, so the chart never renders and the test fails. It made the central sync PR #42 red.

## Changes

| File                                             | Change                                                        |
| ------------------------------------------------ | ------------------------------------------------------------- |
| `frontend/src/mock-returns-chart-error.test.tsx` | Fakes only `Date` at 2026-11-10, like `mock-returns.test.tsx` |

## Tests

- `vitest run src/mock-returns-chart-error.test.tsx` passes.
