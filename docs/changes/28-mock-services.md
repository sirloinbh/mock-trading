# #28 Split the mock order and position code into schema, service and router

## Changes

- `backend/src/mock/orders/` and `positions/`: `schema.ts` (Zod), `service.ts` (SQL and rules), `router.ts` (parse, call, answer). No router contains SQL.
- `backend/src/mock/pricing.ts`: the quote, fee, cash-change and all-in math, `sameDecimal`, and the account row loader that both paths used to keep their own copies of.
- `orders.ts` and `positions.ts` stay as one-line barrels, so every import path (kakao, picks, day-trade, long-hold, openapi, tests) is unchanged.
- `app.param('accountId', readAccountId)` parses the account id once; handlers read `res.locals.accountId`.
- The three copies of the "account exists" query are one `requireAccount`, called by the list services.

## Unchanged

Order-key idempotency, SQL numeric rounding and every response. All 343 backend tests (with a local Postgres) and the OpenAPI route-table test pass without edits.

## Not done as written on the card

The existence check is not in the `router.param` itself: it would run before body validation and turn the "400 before the DB" tests into DB reads, so the param only parses the id and the services check existence after validation.
