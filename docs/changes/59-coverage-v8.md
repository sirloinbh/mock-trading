# #59 Frontend coverage numbers

## Why

The shared CI measures frontend coverage when `@vitest/coverage-v8` is installed (project-standards#1338, #1445). It is now installed, pinned to the `vitest` version 5.0.3.

## Changes

- `frontend/package.json`, `package-lock.json`: `@vitest/coverage-v8` 5.0.3 in devDependencies, installed with `--ignore-scripts --save-exact`.

## Verification

`npm run check`; the CI job summary lists the frontend numbers.
