# #13 The API container receives the app's keys

## Why

The first deploy (2026-11-30) runs, but `compose.yaml` passed none of the price, news, pick or Kakao keys to the API container. The copy cards (#8, #9, #10) added the key names to `.env.example`, but not to compose, so a key set on the server would never reach the app. The three price keys that already exist in SSM had no `@ssm=` tag either, so the deploy did not read them.

## Changes

| File           | Change                                                                                                                                                                                                                      |
| -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `compose.yaml` | The `api` service gets every key the backend reads: the price and quote keys and switches, news, pick and base rate keys, and the seven Kakao keys. Empty values keep each feature off; the Kakao webhook stays fail-closed |
| `.env.example` | `KRX_API_KEY`, `TIINGO_API_KEY` and `KOREAEXIM_API_KEY` read from `/sirloinbh/mock-trading/*` in SSM. Their values are copies of the money-ledger keys. The app keys are now marked `@used=backend,compose`                 |

The other keys (Naver, ECOS, KIS, Kakao) are not in SSM yet. Getting them is mock-trading#5. Each one gets its `@ssm=` tag when its value is stored.

## Tests

- `docker compose config` renders the `api` environment with the new keys.
- `npm run standards:check` and `npm run format:check` pass.
