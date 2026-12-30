# #144 Run a day trade on the day it is chosen

## Why

A position could be marked as a day trade on a later day than it was bought. The reply promised a sale at +5% or -3%, but the next check turned it into a long hold without looking at the price, so the stop-loss never ran.

## Decision

The owner chose on 2026-12-30: a day trade counts from the day it is chosen, not from the day of the buy.

- It is checked that day against +5% / -3% of the original buy price. If the price is already past a level, it can sell within a minute.
- At 15:20 it becomes a long hold, as before.
- It is refused when no price check is left that day: from 15:20, or on a closed market day. The last check starts as 15:20 begins, so 15:20 itself is already too late.

## Changes

- `backend/src/mock/day-trade.ts`: the carry-over from an earlier day looks at `strategy_chosen_at` instead of `opened_at`.
- `backend/src/mock/day-trade-hours.ts` (new): the check hours, shared by the check and the choice.
- `chooseStrategy` answers 409 with the reason when no check is left. The position stays undecided, and long hold can still be chosen.
- The web rule text and the chatbot reply say the same rule. The chatbot gives the reason when it refuses.
- No migration: the choice time was already stored. No existing position is changed.

## Check

Results are in the pull request. The new text was not looked at in a real browser: the PC was too short of memory for a dev server.
