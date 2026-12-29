# #186 One price rule for holdings, and small screen fixes (#154, #156, #158, #161)

Five small cards in one pull request, so the shared CI queue runs once.

## Changes

- **#186 Price rule.** `heldPriceSql` (`backend/src/mock/pricing.ts`) is the one SQL of the #147 rule: the newer of the latest stored close and the account's latest live-book fill, and the close on the same day. The holdings, the journal's result so far and the fallback price of the morning keep-or-sell message all use it. The journal now says "If sold at the latest price", because that price can be a fill.
- **#156 Focus.** After Keep, Sell or a strategy choice the focus goes to the next open question or undecided position, else to the card's heading. After a filter chip is removed it goes to the chip that took its place, else the last chip, else the Start date field.
- **#154 Start over.** A refused reset and an invalid amount are said next to the Reset button. While a position is open, Reset is off and the reason stands below it.
- **#158 Order sheet.** Inside the phone order sheet the "Review order" bar sits at the sheet's bottom edge. On the page it still stays above the tab bar.
- **#161 Docs.** `docs/price-source.md` is copied from money-ledger, and the comment about the sale tax links to its record there. `AGENTS.project.md` states the money rule. `docs/deployment.md` section 4-2 names the three rate limits and how to tell their `429` answers apart.

## Decisions

- Orders, the day-trade rule and the sale itself read their own prices, so when the app buys or sells does not change.
- Reset uses `aria-disabled`, like the other buttons, so it can take the focus and its reason is read out. If the positions cannot be read, Reset stays on and the server still refuses.
- The sheet bar uses `-bottom-6`, not `bottom-0`: browsers measure a sticky offset from inside the scroll area's padding (24px in the sheet), so `bottom-0` left content visible below the bar in Chrome.
- `price-source.md` was copied, not linked, because this app now owns the price code. The #307 record was linked, because it describes files as they were in money-ledger.
- Shared files (`backend/src/standard`, `frontend/src/components`) also cite central docs without a link. They are managed in project-standards and are not changed here.

## Check

- Unit tests of the changed screens, ESLint, Prettier and typecheck: see the PR.
- Browser check of the production build in Chrome with a mocked API, at 390x844, 390x560 and 1440x900: no sideways scroll, focus on the next question after Keep, Reset off with its reason, and 1px (the border) between the bar and the sheet's edge while the sheet scrolls.
- The database tests were not run on the PC (no test database there); CI runs them.
- `npm run links:check`, named in #161, does not exist in this repo.
