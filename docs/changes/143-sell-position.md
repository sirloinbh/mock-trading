# #143 Add a manual sell for an open all-in position

## Why

Two messages told the user to sell the open position, but no route or screen did that. An undecided position is never sold or asked about, and while it is open the daily pick is skipped and the account cannot be reset.

## Changes

- `POST /api/mock/positions/:id/sell`: sells the whole position at the best bid with the reason `manual`, through the same `sellPosition` as the day-trade rule. It has an OpenAPI entry with its response. A sale also ends today's keep-or-sell question of that position, so nobody is asked about a sold one.
- `frontend/src/mock-positions.tsx`: every open position has "Sell now". It reads the order book, shows the quantity and the best bid in a confirmation, and says at which price it sold. A closed market shows its reason and opens no confirmation.
- `GET /api/mock/accounts/:id/holdings` adds `reservedQuantity`, the shares of an open position. "Sell all" in the order form leaves them out and points to "Sell now".

## Decisions

- The sale fills at the best bid of the moment it is confirmed, like the day-trade and keep-or-sell sales. The dialog says so; the bid it shows is not a limit.
- A halted security has no bid and still cannot be sold. That needs a rule from the owner and is registered as #173.

## Check

The positions, order and holdings screen tests, the OpenAPI test, ESLint and typecheck ran locally. The database tests ran in CI. The new button was not looked at in a real browser at 390×844 and 1440×900: the PC was too short of memory for a dev server.
