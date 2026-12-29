# #149 Draw negative returns to the left of zero in the return comparison

## Why

The bars of "Return of your decisions" used the size of the return without its sign, so an account at -12% had the longest bar, in the same direction and colour as a gain.

## Changes

- `ReturnBars` (`frontend/src/return-comparison.tsx`) scales from the biggest loss (or zero) to the biggest gain (or zero). Losses go left from the zero line, gains go right.
- A thin zero line shows only when something is negative. Without a loss the bars look as before.
- The direction and the signed number next to the bar tell a loss, not a colour. The text alternative and the table are unchanged.
- A very small return is a 2px mark now, not 2% of the width, so it cannot look like a real gain next to a loss.

- Each bar has a full-width line under its name and value. Before, every row sized its own columns, so on a phone the zero lines did not line up and the bars had about 30px.
- `--chart-series-1` is now set in `frontend/src/index.css`, for light and dark. The variable came with the copy from money-ledger (#11) without its value, so the account's bar, the line of the return chart and the line of the price chart were never drawn.

## Check

`return-comparison.test.tsx` with a negative account and positive benchmarks, and with no loss; ESLint, Prettier and typecheck. In Chrome (built app, mocked API answers) at 390×844 and 1440×900, light and dark: the loss goes left from one shared zero line, and the return chart draws its line.
