# Journal timeline with in-place notes, and history filter chips (#40)

## Why

The journal was a flat list with a note form behind a button, and the history filter was two plain date fields, an Apply button and a bare "No trades match" line.

## Changes

- `frontend/src/mock-journal.tsx`: orders are grouped by service day (Asia/Seoul) on a vertical timeline. The result is a badge whose text carries the word and the sign ("Realized -₩1,234"), so colour is not the only cue. Both notes ("Why I placed this order" and "Looking back") are edited where they are read: they save when the field loses focus and the text changed, with a Saving and Saved indicator and the server's reason on a refusal. The Edit notes form is gone. Skeleton while loading and an `EmptyState` when there are no trades.
- `frontend/src/mock-history.tsx`: quick chips (Today, 7 days, This month) apply at once; the applied filters show as removable chips; no match shows an `EmptyState` with "Clear all filters". The two date fields and Apply stay as the range picker; 50-per-page loading is unchanged.
- Tests: `mock-journal.test.tsx` rewritten (timeline, days, save on blur once, no resend when unchanged, limit, refusal, skeleton) and `mock-history.test.tsx` (chips, removal, no-match).

## Not in this change

A calendar range picker: the two native date fields stay, because the design system has no range picker yet.

## Checks

- `npm run test -w frontend` (575 passed), `npm run lint`, `npm run typecheck`, prettier.
