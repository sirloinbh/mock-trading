# #149 Draw negative returns to the left of zero in the return comparison

## Why

The bars of "Return of your decisions" used the size of the return without its sign, so an account at -12% had the longest bar, in the same direction and colour as a gain.

## Changes

- `ReturnBars` (`frontend/src/return-comparison.tsx`) scales from the biggest loss (or zero) to the biggest gain (or zero). Losses go left from the zero line, gains go right.
- A thin zero line shows only when something is negative. Without a loss the bars look as before.
- The direction and the signed number next to the bar tell a loss, not a colour. The text alternative and the table are unchanged.
- A very small return is a 2px mark now, not 2% of the width, so it cannot look like a real gain next to a loss.

## Check

`return-comparison.test.tsx` with a negative account and positive benchmarks, and with no loss; ESLint, Prettier and typecheck.
