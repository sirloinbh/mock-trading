# #5 Read the KIS, Kakao, ECOS and Claude keys from SSM

## Why

The keys are stored in SSM, but `.env.example` had no `@ssm=` tag for them, so the deploy did not read them ([#5](https://github.com/sirloinbh/mock-trading/issues/5)). The Naver keys are tagged in #118.

## Changes

| File                                                      | Change                                                                                                                                                                                                                                     |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `.env.example`                                            | `@ssm=` tags: `KIS_APP_KEY`, `KIS_APP_SECRET`, `KAKAO_REST_API_KEY`, `KAKAO_CLIENT_SECRET`, `KAKAO_TOKEN_KEY` and `KAKAO_SKILL_SECRET` under `/sirloinbh/mock-trading/`; `ECOS_API_KEY` and `ANTHROPIC_API_KEY` under `/sirloinbh/shared/` |
| `backend/src/prices/ecos.ts`, `backend/test/ecos.test.ts` | Comments: the table, item code and response shape are now checked with a real key                                                                                                                                                          |

## Effect in production

- KIS live prices and the order book, and the ECOS base rate, are on from the first deploy with these tags.
- The daily Claude pick (weekdays 08:00) is on once there is news. It uses the shared key, which is credit B in ADR-0036 of project-standards: prepaid, no auto-reload. It buys only with mock money.
- Kakao stays "not set up": `KAKAO_REDIRECT_URI` is not in the server `.env`. The webhook also refuses every request, because `KAKAO_ALLOWED_USER_IDS` is empty (#6).

## Check

- One real ECOS run through `ecosBaseRateSource` with the SSM key (2026-12-26): 2,549 rows from 2020-01-01 to 2026-12-23, latest 3.25. No key value was printed.
- The reader policies of the server allow `ssm:GetParameter` on `/sirloinbh/shared/*` and `/sirloinbh/mock-trading/*`, and the deploys on 2026-12-25 read the three price keys without a warning.
- Every step of `npm run check` and `npm run standards:check` pass, run side by side. Frontend: all 950 tests ran, 947 passed and 3 skipped; 152 files ran in the `vmThreads` pool, and 4 files that pool cannot run (missing browser globals) passed in the default pool. Backend: 193 tests, 163 passed, 30 skipped. DB tests are skipped locally (no test database) and run in CI.
