# Order ticket with a segmented Buy/Sell, a quantity stepper and a sticky review bar (#36)

## Why

The order form showed Buy and Sell as two pressed buttons, took the quantity in a plain text field, and on a phone the submit button could scroll out of sight while typing the note (UI Pattern Atlas: segmented control, number stepper, sticky action bar).

## Changes

- `frontend/src/mock-order.tsx`: Buy/Sell is the design system's `SegmentedControl`; the quantity is a `NumberInput` with minus and plus buttons (0 to 1,000,000; the whole-number check and its messages are unchanged); a "Sell all N held" shortcut shows on Sell when the caller passes `heldQuantity` (whole shares only); the Review order button sits in a bar that is sticky above the bottom tab bar on a phone and plain from 640px.
- `frontend/src/mock-holdings.tsx`: passes the held quantity to the ticket.
- Tests: `mock-order.test.tsx` (segmented control, stepper and its limit, sell-all), `mock-holdings.test.tsx` (the Sell choice is a radio now).

## Not in this change

Two tasks of the card stay open on #36: opening the ticket in a bottom sheet on phones, and showing the cash-after line in the sticky bar (the preview comes from the server when the order is reviewed, so it still shows in the confirm dialog).

## Checks

- `npm run test -w frontend` (560 passed), `npm run lint`, `npm run typecheck -w frontend`, prettier.
