# #118 Call Naver news search through NAVER API HUB

## Why

The Naver Developers search API moved to NAVER API HUB on Naver Cloud Platform. The keys stored on 2026-12-22 answer 401 on the old endpoint, so the news fetch could not work with them ([#118](https://github.com/sirloinbh/mock-trading/issues/118)).

## Changes

| File                         | Change                                                                                                                                                          |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `backend/src/news/source.ts` | Endpoint `https://naverapihub.apigw.ntruss.com/search/v1/news` with `format=json`; headers `X-NCP-APIGW-API-KEY-ID` and `X-NCP-APIGW-API-KEY`                   |
| `backend/test/news.test.ts`  | Checks the exact URL, query parameters and headers                                                                                                              |
| `.env.example`               | `NAVER_CLIENT_ID` and `NAVER_CLIENT_SECRET` are read from `/sirloinbh/shared/naver-client-id` and `/sirloinbh/shared/naver-client-secret` in SSM on each deploy |

The response shape is unchanged (`items` with `title`, `originallink`, `link`, `description`, `pubDate`), so the parser stays as it is.

## Check

- One real call through `naverNewsSource` with the SSM keys (2026-12-26, query 경제): 30 items returned and parsed. No key value was printed.
- Every step of `npm run check` and `npm run standards:check` pass (steps run side by side). Frontend 947 passed, 3 skipped; backend: 193 tests, 163 passed, 30 skipped, 0 failed. The DB tests are skipped locally (no test database) and run in CI.

From the first deploy with these tags, the weekday 07:30 news job runs in production.
