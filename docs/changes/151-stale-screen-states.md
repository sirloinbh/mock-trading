# #151 Fix stale error, empty and loading states on the mock screens

## Why

After an ordinary network error the mock screens kept telling something untrue: "Cannot reach the server" above correct data, "No positions yet" when the positions could not be read, search results that vanished on every window focus, and a date error that stayed after Clear filters.

## Changes

- `useLoadError` (`query-reads.ts`) takes the section's notice and clears the message it put there when the read works again. It remembers its own notice object, so a message of another action stays, even one with the same words. All ten sections use it.
- Positions: the empty state shows only for a loaded, empty list. A failed load without data offers "Try again", and the focus moves to the card heading while it loads.
- Security search: saved results stay on screen during a refetch. "Searching" shows for a first load or the same text searched again by the user.
- Trade history: Clear filters, Apply, the chips and the quick ranges go through one function. It clears the message, and loads again when the same filters had failed, so a cleared error never leaves an endless "Loading".

## Check

New tests: `query-reads.test.tsx`, and one each in the positions, history and search tests. The other screen tests that use the hook, ESLint, Prettier and typecheck ran too. See the PR for the browser check.
