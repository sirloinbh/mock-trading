# #30 Trade history and journal on infinite queries

## Changes

- `mock-history.tsx`: `useInfiniteQuery` keyed by the applied filters (`before` = the last order id as the page param); `keepPreviousData` keeps the old list while new filters load. The hand-kept `more` page state, `loadingMore` flag and the "still current?" check are gone.
- `mock-journal.tsx`: the same for the journal; saving a note is a `useMutation` whose result is written into the cached row before every mock read reloads.
- `mock-history.test.tsx`: one expectation changed on purpose (see below).

## Behavior change

After an order, the loaded pages reload together (the list stays as far as the user had scrolled) instead of starting again from the newest 50. The new trade is on top either way.

## Not changed

`mock-history.tsx` keeps one `useState` (`lastShown`): the list stays on screen when the load for new filters fails, which the query's placeholder data does not cover. Filters, messages and the 50-per-page size are the same.
