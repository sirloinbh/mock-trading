# Overview: KPI cards, a return sparkline, a question banner and an empty state (#37)

## Why

The Overview card was three text rows with no trend, a plain text line for the first run, and no hint when keep-or-sell questions were waiting (UI Pattern Atlas: KPI card, sparkline, alert banner, empty state, skeleton).

## Changes

- `frontend/src/dashboard.tsx`: Total assets, Gain/loss and Return are `StatCard`s. Gain/loss and Return carry an up or down icon plus the sign in the text, so colour is not the only cue. The card also reads the saved daily returns and the open keep-or-sell questions with the account summary; if either of those two fails, the KPI cards still show without it. An `AlertBanner` says how many questions are waiting, with an "Answer now" link. Without an account the card is an `EmptyState` with a "Create account" button. Loading shows three skeleton blocks.
- `frontend/src/return-sparkline.tsx` (new): a plain SVG line of the daily return (no chart library on the Overview) with a text alternative naming the first and last day and their returns. Fewer than two days draws nothing.
- Tests: `dashboard.test.tsx` (30 snapshots draw the sparkline with its text, a failed trend keeps the cards, the banner, loading, empty and error states).

## Checks

- `npm run test -w frontend` (564 passed), `npm run lint`, `npm run typecheck -w frontend`, prettier.
