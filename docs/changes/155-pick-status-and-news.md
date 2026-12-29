# #155 Say why there is no pick, and keep the news of a pick in a backup (#141)

Both cards add to the daily pick's tables, so they share one migration and one pull request.

## Changes

- **Run state (#155).** The new table `pick_runs` has one row per person and day: market closed, skipped for an open position, no news, no valid pick, picked, buy skipped, buy failed or bought, with the reason when something went wrong. The pick and buy jobs overwrite it as the day goes on.
- `GET /api/picks` adds `run` (`status` and `reason`, or null). Without a saved row, today's answer is worked out from the KRX calendar and the open positions, because the job does not run at weekends and has not run before 08:00.
- The card says why there is no pick or why the pick is not bought yet, and always says that the pick is bought automatically with all the available cash.
- **News of a pick (#141).** `daily_picks.news` keeps the id, title, link and publisher of the cited headlines. The view reads it, and a pick stored before this change still reads `news_items`.
- The backup writes the headlines of every pick, also of older ones. Restoring a file made before this change still works; its picks show no news instead of unrelated headlines, and the card then leaves the "News behind it" part out.

## Decisions

- Stored the headlines on the pick instead of exporting `news_items`: no ids have to be remapped, and the news behind a trade no longer depends on another table.
- The migration `009_pick_runs.sql` only adds a table and an empty column. It changes no stored row, so existing picks are not filled in.
- Saving the state never throws. If it fails, it is logged as `pick_run_not_saved`, and the pick and the buy go on. When the app buys or sells does not change.
- The card does not show the text of a database error; it says "An unexpected server error occurred". The log has the full text.
- `pick_runs` is bookkeeping, so the backup leaves it out.

## Check

- `daily-pick.test.tsx` (10 tests), ESLint, Prettier and typecheck: see the PR.
- New database tests in `picks.integration.test.ts` and `backup.integration.test.ts`. There is no test database on the PC, so CI runs them.
- Browser check of the production build in Chrome with a mocked API at 390x844 and 1440x900: skipped day, failed buy, and a pick without headlines.
