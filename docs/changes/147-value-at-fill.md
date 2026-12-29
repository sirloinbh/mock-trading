# #147 Value a holding bought from the live book at its fill price until a newer close exists

## Why

An all-in buy fills at the live ask, but the account was valued at the latest stored close, which is the previous day's. The price move before the buy showed as a gain or loss right after it (close 10,000, bought at 11,000: about -9%), and the snapshot of the buy day kept it.

## Changes

- `accountValue` (`backend/src/mock/holdings.ts`) takes the newer of the latest stored close and the account's latest order-book fill (`fill_source = 'book'`). On the same day the close wins. The holdings, the daily snapshot, the chatbot and the stored-price fallback of the daily summary all read this one value.
- `GET /api/mock/accounts/:id/holdings` adds `priceSource` (`close` or `fill`). The holdings table says "Dec 30 fill" instead of "close", and its column is now "Latest price".
- The daily summary counts such holdings as "at the fill price".

## Decisions

- No stored snapshot of an earlier day is rewritten. As before, only today's row is saved again.
- A holding with a book fill and no stored close at all is now valued at the fill. Before, its value was unknown.
- Orders and the day-trade rule read their own prices, so when the app buys or sells does not change.
- The journal ("If sold at the latest close") and the fallback of the morning keep-or-sell message still use the stored close. They are outside this card.

## Check

`mock-positions`, `mock-orders`, `kakao-daily-summary` and `kakao-skill` integration tests, `kakao-notifier.test.ts`, `mock-holdings.test.tsx`, ESLint, Prettier and typecheck.
