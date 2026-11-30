# #9 Copy the daily picks, news and benchmark backend

## Why

Mock trading moves out of money-ledger into this app (#7). This card copies the daily Claude pick, the economy news, and the return comparison with the Bank of Korea base rate, as they are on money-ledger `main`. Kakao (#10), the screens (#11), the data copy (#12) and the deploy (#13) are other cards.

## Changes

| File                                                                    | Change                                                                                                                                                                                                                                                                 |
| ----------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `backend/src/picks/*.ts`                                                | Copied: Claude client (plain `fetch`, no SDK) and its fake, prompt, run, store, the all-in buy (`pickBuyDeps`), the 08:00 weekday queue and the `/api/picks` router                                                                                                    |
| `backend/src/news/*.ts`                                                 | Copied: Naver news source and fake, store, the 07:30 weekday queue and the `/api/news` router                                                                                                                                                                          |
| `backend/src/benchmark.ts`, `backend/src/benchmark-fetch.ts`            | Copied: the `/api/mock/accounts/:accountId/return` route (time-weighted return against deposit and index) and the base rate fetch queue. `accountReturn` and `benchmarkReturns` are no longer exported, because only the Kakao code uses them (#10 exports them again) |
| `backend/src/prices/ecos.ts`, `backend/src/prices/benchmark-sources.ts` | Copied: the ECOS base rate client and the base rate source type and fake                                                                                                                                                                                               |
| `backend/src/app.ts`                                                    | Mounts `/api/mock/accounts/:accountId/return` before `/api/mock/accounts` (as money-ledger), `/api/news` and `/api/picks`. New options `news`, `newsLog` and `pick`                                                                                                    |
| `backend/src/server.ts`                                                 | Starts the news (07:30), pick (08:00, all-in buy through `pickBuyDeps`) and base rate queues. Without an Anthropic key there is no pick. `onBought` (KakaoTalk) is not wired; it stays optional for #10                                                                |
| `backend/src/openapi.ts`, `docs/openapi.json`                           | Entries for the return, news and picks routes; regenerated with `npm run openapi`                                                                                                                                                                                      |
| `database/migrations/005_picks_news_benchmark.sql`                      | `base_rates`, `news_items`, `daily_picks` with the two foreign keys to `securities` and `mock_orders`                                                                                                                                                                  |
| `.env.example`                                                          | Key names `NAVER_CLIENT_ID`, `NAVER_CLIENT_SECRET`, `NEWS_SOURCE`, `ANTHROPIC_API_KEY`, `PICK_MODEL`, `PICK_SOURCE`, `ECOS_API_KEY` (no values)                                                                                                                        |
| `backend/test/*`                                                        | Copied tests, listed under Tests; `openapi.test.ts` lists the three new mounts                                                                                                                                                                                         |

No package was added: the Claude call uses `fetch`.

### Migration

The tables are the final state of money-ledger migrations 028, 040, 043 and 048 (the foreign keys). I applied all money-ledger migrations to a throwaway Postgres 17, applied 001 to 005 of this repo to a second database, ran `pg_dump --schema-only` for the three tables on both and compared: identical (columns, types, checks, indexes, foreign keys). 005 can be run again.

## Check

None. The KakaoTalk message of the pick (`onBought`) and the Kakao pick test come with #10.

## Tests

- Backend with a local Postgres 17: 255 tests, 255 pass (was 196). New files: `ecos`, `news` (unit and DB), `picks` (unit and DB), `picks-buy` (DB), `benchmark` (DB), `benchmark-fetch` (DB).
- `npm run check`, `npm run knip` (exit 0, no new ignores) and `npm run standards:check` pass.
