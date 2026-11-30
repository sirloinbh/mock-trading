# #10 Copy the Kakao skill webhook, notifier and commands

## Why

Mock trading moves out of money-ledger into this app (#7). The KakaoTalk channel, the chatbot and its skill webhook (money-ledger#311 to #314) run here too, as they are on money-ledger `main`. The screens (#11), the data copy (#12) and the deploy (#13) are other cards.

## Changes

| File                                                           | Change                                                                                                                                                                                                                                                                                                                         |
| -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `backend/src/kakao/*.ts`                                       | Copied unchanged: Kakao API client and fake, AES-256-GCM token crypto, service (connection and login state), notifier, messages, the OAuth `kakaoRouter`, the skill webhook (secret header and user allowlist) with its commands, the pick, day-trade and long-hold event messages, the comparison and the daily summary queue |
| `backend/src/app.ts`                                           | Mounts `/api/kakao` (option `kakao`) and the public `/kakao/skill` webhook (option `kakaoSkill`) before the app-wide JSON parser and the sign-in, as in money-ledger                                                                                                                                                           |
| `backend/src/server.ts`                                        | Builds the Kakao service and one notifier; wires `onBought` (pick), `onSold` (day trades), the long-hold question hook, and `kakaoDailySummaryQueue` with the comparison and the live price                                                                                                                                    |
| `backend/src/benchmark.ts`                                     | `accountReturn` and `benchmarkReturns` are exported again, because the Kakao comparison uses them                                                                                                                                                                                                                              |
| `backend/src/openapi.ts`, `docs/openapi.json`                  | Entries for the five `/api/kakao` routes; regenerated with `npm run openapi`. The webhook is public and, as in money-ledger, not in the table                                                                                                                                                                                  |
| `database/migrations/006_kakao.sql`                            | `kakao_connection`, `kakao_login_states`, `kakao_commands` (with the final `command` check and the index)                                                                                                                                                                                                                      |
| `.env.example`                                                 | Key names `KAKAO_REST_API_KEY`, `KAKAO_CLIENT_SECRET`, `KAKAO_REDIRECT_URI`, `KAKAO_TOKEN_KEY`, `KAKAO_APP_URL`, `KAKAO_SKILL_SECRET`, `KAKAO_ALLOWED_USER_IDS` (no values; #13 sets them)                                                                                                                                     |
| `backend/test/kakao*.test.ts`, `helpers.ts`, `openapi.test.ts` | Copied tests, listed under Tests; `runMigration` added to the helpers; `openapi.test.ts` lists the `/api/kakao` mount and passes a stub service                                                                                                                                                                                |

Left out: `budgetAlertQueue` (budget overrun alerts), which only serves the ledger. No Kakao file in `backend/src/kakao` refers to the ledger, so nothing else had to be cut. No package was added.

### Migration

The tables are the final state of money-ledger migrations 029, 039 and 045 (no later migration touches them). I applied all money-ledger migrations to a throwaway Postgres 17, applied 001 to 006 of this repo to a second database, ran `pg_dump --schema-only` for the three tables on both and compared: identical (columns, types, checks, defaults, indexes). 006 can be run again. The container was removed.

## Not in this card

Registry `service.publicOrigin` (central repo), the CloudFront edge (shared-aws-infrastructure#140), the Kakao console webhook URL (user step), the Kakao card in the screens (#11), and the deploy and settings values (#13).

## Tests

- Backend with a local Postgres 17: 337 tests, 337 pass (was 255 after #9 plus 82 new). New files: `kakao`, `kakao-notifier`, `kakao-skill` (unit and DB), `kakao-pick`, `kakao-day-trade`, `kakao-long-hold`, `kakao-comparison`, `kakao-daily-summary` (DB), and the Kakao routes in `kakao.integration`.
- `npm run check`, `npm run knip`, `npm run standards:check` and `npm run format:check` pass.
