# #153 Explain strategy rules and show the result on position rows

## Why

A strategy is chosen once and "Day trade" sells the whole account by itself, but the screen did not say so. "Sell" on the morning card sold with one press. A sold row listed five amounts and left the result to the reader.

## Changes

- Positions, "Undecided": the rule of each strategy and "You choose once" stand above the buttons, and screen readers get them as the description of the choice.
- Keep or sell: "Sell" opens a confirmation with the quantity and the best bid. Before the market opens there is no order book, so it says there is no live price and the answer can still be given.
- Sold rows lead with the net result in won and percent and the reason (take profit, stop loss, manual sale). Fees and tax stay below. The API already returned these values.
- A carried-over position says it was a day trade that was not filled and when it became a long hold.

## Decisions

- The text says a day trade sells "only on the day it was bought", because that is what the app does today. #144 decides whether that changes; the sentence then changes with it.
- "Keep" stays one press: it sells nothing.
- Only the screen changes. When the app buys or sells is the same.

## Check

`mock-positions.test.tsx` and `mock-keep-or-sell.test.tsx`, ESLint, Prettier and typecheck. See the PR for the browser check.
