# #152 Put keep-or-sell, positions and search above the journal and history

## Why

The question that closes at 15:00, the undecided positions and the search to buy from were below the whole account history. On a 390px phone with six orders "Keep or sell" started 7,226px down the page. "Answer now" on Overview opened the page at the top, far from the question.

## Changes

- The Mock trading page order is now: keep or sell, today's pick, the account with its holdings, positions, security search, and then the records (return trend, comparison, journal, history, previous accounts).
- The records moved from `mock-account.tsx` to the new `mock-records.tsx`. They read the same cached account, so there is no extra request.
- "Answer now" links to `/mock-trading#keep-or-sell`. The card appears only after its questions load, so it scrolls and takes the focus itself, once per visit.

- The sections load in their own file (`mock-sections.tsx`) when the page is opened. With #147, #149 and #151 merged the first load was 192.1 KiB, over its 192 KiB budget, so CI on main failed. The heading shows at once; a failed download says so and offers "Try again" (the same boundary as the charts).

The empty states that say "below" are still right: the search is below the holdings and the positions.

## Decisions

- One long page instead of tabs: it keeps the change to the order only.
- Today's pick stays near the top, after the question, because it is about today.
- The README screenshots are taken again by the scheduled `screenshots` workflow.

## Check

`mock-trading.test.tsx` (order of all sections), the keep-or-sell, dashboard and account tests, ESLint, Prettier and typecheck. The e2e spec checks the order in CI. See the PR for the browser check.
