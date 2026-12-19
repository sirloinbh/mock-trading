// Managed file. Edit it in sirloinbh/project-standards templates/app/backend/src/standard/
// The body of GET /api/health with the deployed commit (#1621). The admin console's operations screen asks every app's
// /api/health and shows the git hash in `commit`. The deploy script tags the images with the commit
// (`IMAGE_TAG`, templates/deploy/deploy/remote-deploy.sh.tmpl); the app's compose.yaml hands it to the api container:
//
//   api:
//     environment:
//       APP_COMMIT: ${IMAGE_TAG:-}
//
// and the app's health route answers with `res.json(healthBody())` after its database check.
//
// It imports nothing, so it runs in every app. Without APP_COMMIT, or with a value that is not a git hash (for example
// the `none` the deploy script uses before the first deploy), `commit` is null and the console shows "-".

/** Short or full git hash in lower-case hex. */
const COMMIT_PATTERN = /^[0-9a-f]{7,40}$/;

export function appCommit(env: Record<string, string | undefined> = process.env): string | null {
  const value = env['APP_COMMIT']?.trim().toLowerCase();
  return value && COMMIT_PATTERN.test(value) ? value : null;
}

export function healthBody(env: Record<string, string | undefined> = process.env) {
  return { status: 'ok' as const, commit: appCommit(env) };
}
