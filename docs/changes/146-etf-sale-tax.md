# #146 Charge no securities transaction tax on Korean ETF sales

## Why

ETF units are exempt from the securities transaction tax, but every sale of an all-in position paid 0.2%. Selling a 10,000,000 won ETF position took 20,000 won that does not exist off the cash and the net gain.

## Changes

- `pricing.ts`: `amountsOf` takes the security kind and charges 0 for `etf`, 0.2% for `stock`.
- `positions/service.ts`: the all-in preview, the buy and the sale read `securities.kind`. This covers the day-trade, keep-or-sell and "Sell now" sales, which all go through `sellPosition`.
- The "Sell now" dialog says the transaction tax is for a stock.

## Decisions

- Only new sales change. Orders, net gains and snapshots that are already stored stay as they were saved; there is no migration.
- When the app sells does not change: the day-trade rule compares prices, not the tax.
- The order preview needed no change. The sticky bar previews the close-price order (#52), which has never charged a transaction tax, so the preview and the saved order already agree (both 0). Whether a close-price sale of a stock should pay the 0.2% is a separate rule for the owner.

## Check

`mock-positions.integration.test.ts` (a new ETF sale beside the stock sale), ESLint, Prettier and typecheck.
