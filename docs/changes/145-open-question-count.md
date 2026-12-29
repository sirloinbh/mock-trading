# #145 Count only open keep-or-sell questions on the Overview banner

## Why

The questions endpoint returns every question of today, and the Overview counted them all. After the answer, or after the 15:00 cutoff, the banner still said a question was waiting.

## Changes

- `frontend/src/dashboard.tsx`: the banner counts only questions whose status is `open`.
- `frontend/src/dashboard.test.tsx`: the rows have a status, one answered row is not counted, and a kept, queued, sold or expired question shows no banner.

## Check

The dashboard test file, ESLint and typecheck ran locally; CI runs the full check. The layout did not change, so there was no separate look in a browser.
