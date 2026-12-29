# Mock Trading project-specific instructions

This file holds rules that apply only to mock-trading. The common instructions are in [AGENTS.md](AGENTS.md) (centrally managed). If the two files differ, this file wins.

## Service rules

- Service name: Mock Trading.
- Dates are `YYYY-MM-DD`, and the service time zone is `Asia/Seoul`.
- Money and share amounts are calculated, rounded and compared in SQL `numeric`, never as JS floating-point numbers. JS may add or compare whole-won integers within the safe range (`MAX_WON` in `backend/src/money.ts`) and print the values it gets.
- Validate input on the server too. The source of the input schemas is `shared/contract.ts`.

## Work procedure (in addition to the common procedure)

- After opening a PR, review it 1 or 2 times with std-code-review section 8 (more only while blocking findings remain). Apply the improvements as additional commits, and register fixes that are too big for this PR as new issues.
- **When all required CI checks on the final head pass, the agent merges the PR** (`--merge --match-head-commit <the verified SHA>`). Do not merge while a check is failing or in progress, do not bypass protection rules (for example `--admin`), do not approve your own PR, do not push directly to main, and do not force push.
- Once production deploy is connected, merging to main is the deploy. At that point, add the deploy check procedure to this section ([Deployment and operations](docs/deployment.md)).

## Project-specific skills and docs

- Use the common skills (`std-*`). If a procedure needed only by this project appears, create it as `skills/trading-*` and list it here.

## Project-specific verification commands

- Unit tests: `npm test`. The backend uses node:test (`backend/test`), and the UI uses Vitest and Testing Library (`frontend/src/*.test.tsx`).
- Browser checks: `npm run test:e2e`. Point `E2E_DATABASE_URL` (or `TEST_DATABASE_URL` if it is not set) at a test DB prepared with `db:migrate`. It uses API port 3213 and web port 5313, and never points at a personal DB.
- If the app has `shared/contract.ts` (opt-in, ADR-0026): edit it, then run `npm run contract:sync`. Do not edit the copy `backend/src/contract.ts` directly; the frontend imports `shared/contract.ts` itself.
