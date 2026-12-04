// Managed file. Edit it in sirloinbh/project-standards scripts/
// Fails a pull request that adds a migration file which sorts before the newest migration already on main. Vendored into the apps as
// .standards/migration-order.mjs; called by reusable-app-ci.yml on pull requests.
//
// Why: the deploy runner (backend/src/standard/migrations.ts) refuses "A new file sorts before the applied <last>: <file>", so a merged PR like
// that is green in CI but never reaches production (dev-career-portfolio, 2026-12-04: 020_education_attachments.sql after 022_...). The fix is
// to renumber the new file after the newest one on main.
//
//   node .standards/migration-order.mjs            (in the merge commit CI checks out: HEAD^1 is main, HEAD adds the pull request)
//   node .standards/migration-order.mjs --base <ref>
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = 'database/migrations';

/** One error line per added file whose name sorts before the newest name on main. Same plain string comparison as the runner. */
export function orderErrors(baseNames, addedNames) {
  const last = [...baseNames].sort().at(-1);
  if (!last) return [];
  return [...addedNames]
    .sort()
    .filter((name) => name < last)
    .map((name) => `${name} sorts before ${last}, the newest migration on main. Rename it so it sorts after ${last}; the deploy refuses to apply it otherwise.`);
}

const git = (args) => execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
const sqlNames = (text) =>
  text
    .split('\n')
    .map((line) => path.posix.basename(line.trim()))
    .filter((name) => name.endsWith('.sql'));

function main(argv) {
  const at = argv.indexOf('--base');
  const base = at >= 0 ? argv[at + 1] : 'HEAD^1';
  let baseNames;
  let addedNames;
  try {
    baseNames = sqlNames(git(['ls-tree', '--name-only', base, `${DIR}/`]));
    addedNames = sqlNames(git(['diff', '--name-only', '--diff-filter=AR', base, 'HEAD', '--', `${DIR}/*.sql`]));
  } catch (error) {
    // No base (a shallow clone without a parent): nothing to compare, so do not block the pull request.
    console.log(`migration-order: skipped, cannot read ${base} (${error instanceof Error ? error.message.split('\n')[0] : 'git failed'})`);
    return 0;
  }
  const errors = orderErrors(baseNames, addedNames);
  for (const message of errors) console.log(`::error title=Migration order::${message}`);
  console.log(`migration-order: ${addedNames.length} new file(s) checked against ${baseNames.length} on ${base}, ${errors.length} error(s)`);
  return errors.length > 0 ? 1 : 0;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) process.exitCode = main(process.argv.slice(2));
