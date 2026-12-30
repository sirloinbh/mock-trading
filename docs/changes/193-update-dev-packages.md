# #193 Update flagged development packages

- Issue: [#193](https://github.com/sirloinbh/mock-trading/issues/193)
- Branch: `chore/193-update-dev-packages`

## Changes — 2026-12-30

| Package   | Before | After   |
| --------- | ------ | ------- |
| minimatch | 11.0.9 | 11.0.13 |

- `package-lock.json` only. `package.json` is unchanged. parse5, entities and semver already have the fixed versions here.
- The owner said yes to exactly these versions on 2026-12-30. The answer is recorded on the issue.
- All of them are development packages. The deployed app does not contain them, and no app code changed.

## Verification

- Lockfile diff: only the entries in the table changed. `npm install --package-lock-only --ignore-scripts` afterwards left the file unchanged, so npm needs no other package to move.
- `npm audit --package-lock-only`: 0 findings.
- `npm run check` was not run in full locally because the PC is short of memory. The PR's CI runs it.
