# Mock Trading

A personal service for practicing investment decisions with mock trades, daily picks, news and return comparison, with Kakao alerts.

## What and why

Mock Trading lets one person try investment decisions with no real money: place mock orders at real quotes, see how a pick or a long hold would have done, and compare the result with a bank base rate. It started inside money-ledger and moved out on its own (#1226), so real-money bookkeeping and practice trading stay apart. There is one user (the owner); sign-in is the shared owner-only sign-in.

## Screenshots

Taken by CI from fake seed data (desktop and phone, dark and light themes); no real account data appears in them.

| Overview (dark)                                               | Overview (light)                                                |
| ------------------------------------------------------------- | --------------------------------------------------------------- |
| ![Overview, dark](docs/screenshots/overview-desktop-dark.png) | ![Overview, light](docs/screenshots/overview-desktop-light.png) |

| Mock trading (dark)                                                   | Mock trading (light)                                                    |
| --------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| ![Mock trading, dark](docs/screenshots/mock-trading-desktop-dark.png) | ![Mock trading, light](docs/screenshots/mock-trading-desktop-light.png) |

On a phone: [overview](docs/screenshots/overview-phone-dark.png), [mock trading](docs/screenshots/mock-trading-phone-dark.png).

## Demo

The app is private (owner-only sign-in), so there is no public demo. To try it, follow [Run](#run); the dev stack shows fake quotes and fake data.

## Features

- Mock account with buy and sell orders, positions, holdings, a trade history and a journal note per trade.
- Security search with quotes from KIS (Korea) and other price sources; day-trade and long-hold modes.
- A daily pick from Claude (08:00 on trading days) with an all-in mock buy after the 09:00 open, and a keep-or-sell prompt.
- Economy news from Naver (07:30 on weekdays) next to the picks.
- Return chart and comparison of the mock return with the Bank of Korea base rate.
- KakaoTalk alerts and a chatbot skill (daily summary, pick and trade events, commands).
- In-app JSON backup and restore from Settings.

## Architecture

```text
browser (React + Vite) → API (Express, Zod) → PostgreSQL
                              ├─ job runner: prices, picks, news, daily summary
                              └─ outside services: KIS, KRX, Naver, Claude, Kakao
```

- `frontend/`: React, TypeScript and TanStack Query; one page per area (overview, mock trading, settings).
- `backend/`: Express routers split by area (`mock`, `prices`, `picks`, `news`, `kakao`); input schemas live in `shared/contract.ts` and are checked on the server too.
- `database/`: numbered SQL migrations, PostgreSQL 17.

## Technical highlights

- Every outside service has a fake (KIS, Naver, Claude, Kakao), so tests, e2e and local runs make no network calls.
- Orders, positions and the all-in math are split into schema, service and router layers, and the money math is shared by the web order, the pick buy and the Kakao commands.
- Backup and restore run in one repeatable-read snapshot and one transaction, and refuse a newer-migration file or a database that already has trading data.
- Kakao tokens are stored with AES-256-GCM, and the skill webhook needs a secret header and a user allowlist.

## Run

```powershell
Copy-Item .env.example .env   # change the password, then run
docker compose up --build -d
```

Open http://localhost:8113 . Data is stored in the `trading-data` volume; `docker compose down -v` deletes it. Build, test and contribution steps, the command table and the ports are in [CONTRIBUTING.md](CONTRIBUTING.md); deploy and backups are in [docs/deployment.md](docs/deployment.md) and [docs/backup-restore.md](docs/backup-restore.md).
