# Holdings as a sortable table, positions grouped by strategy (#39)

## Why

Holdings and positions were two plain lists with their own loading text and one-line empty messages, and the order form expanded inside a holding, so a long list pushed the account card away.

## Changes

- `frontend/src/mock-holdings.tsx`: the holdings are the shared `DataTable` (caption "Holdings"): sortable Shares, Valuation, Cost basis, Gain/loss and Return columns with `aria-sort` on the header, and a card list on a phone (`phone="cards"`). Loading shows skeleton rows and an empty account shows an `EmptyState` that points to the search. The Order button on each row opens the order form in a `ResponsiveModal` (a sheet on a phone), which also finishes the phone-sheet task of #36. Sold-out holdings close the modal and say so, as before.
- `frontend/src/mock-positions.tsx`: open positions are grouped under Undecided, Day trade and Long hold headings with counts, then Sold; skeleton while loading and an `EmptyState` when there are none.
- Tests: `mock-holdings.test.tsx` (columns, sorting by return, cards, skeleton, empty state, order modal), `mock-positions.test.tsx` (groups), `mock-account.test.tsx` (the reset test follows the modal).

## Not in this change

The tooltip on stale quotes: the table already says "Delayed" in the close text and the design system has no tooltip component yet.

## Checks

- `npm run test -w frontend`, `npm run lint`, `npm run typecheck`, prettier.
