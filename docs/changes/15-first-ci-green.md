# #15 The first commit passes CI

## Why

The scaffold commit and the first sync PR (#14) failed in `ci / e2e` and `ci / verify` (knip). See sirloinbh/project-standards#1271.

## Changes

| File                           | Change                                                                                                                                                                                                           |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `e2e/overview.spec.ts`         | Expects "Server connected", the status text the page shows                                                                                                                                                       |
| `package.json`                 | Adds the `dev` and `test:skills` scripts. `contract:check` runs `scripts/test/contract.test.mjs`, and `check` runs `test:skills`. Removes the root `@sirloinbh/tsconfig`; `backend/` and `frontend/` keep theirs |
| `package-lock.json`            | Drops the root `@sirloinbh/tsconfig` entry                                                                                                                                                                       |
| `backend/src/routes/shared.ts` | Re-exports only `createErrorHandler`, `notFound` and `requestLog`. Add the other helpers with the first route that needs them                                                                                    |

The central scaffold gets the same change in sirloinbh/project-standards#1292.

## Tests

- `knip` exits 0 (configuration hints only).
- `format:check`, `lint`, `contract:check`, `skills:check`, `test:skills`, `typecheck` and `build` pass.
- Frontend tests: 71 files, 389 pass.
- The backend tests and e2e need the CI database.
