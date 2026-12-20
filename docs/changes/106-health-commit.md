# Report the deployed commit in /api/health (#106)

- `compose.yaml`: the `api` service gets `APP_COMMIT: ${IMAGE_TAG:-}`.
- `GET /api/health` adds `commit` (from the synced `standard/health.ts`; null without a git hash) to its answer.
- The health test expects `commit: null`.

Why: the admin operations screen shows each app's deployed commit (project-standards#1693).

Checks: CI (typecheck, lint, backend tests, build). After deploy: public health `commit` equals `/opt/mock-trading/.deployed`.
