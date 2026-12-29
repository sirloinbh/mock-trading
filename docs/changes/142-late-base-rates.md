# #142 Fetch base rates that ECOS publishes a few days late

## Why

ECOS (the Bank of Korea statistics API) publishes a day's base rate about three days late. The daily fetch asked only for the days after its bookmark and then moved the bookmark to today even when nothing came back, so the days published later were never asked for again. After a rate change the deposit comparison would have kept the old rate with no error.

## Changes

- `backend/src/benchmark-fetch.ts`: the request starts after the newest stored rate, and always covers at least the last 14 days. The bookmark (`price_fetch_state`) now only stops a second request on the same day.
- `backend/test/benchmark-fetch.integration.test.ts`: the test that pinned "no rows counts as checked" is replaced. New tests: a rate published three days late is stored by a later run, and days an earlier version skipped are asked for again.

## Decision

No migration resets the bookmark. The start no longer depends on it, so the first run on the day after the deploy fetches the skipped days by itself.

## Check

ESLint and typecheck ran locally. The tests need a database and ran in CI. In production, the first run after the deploy day should bring `base_rates` up to the newest ECOS date.
