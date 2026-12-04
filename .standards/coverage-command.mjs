// Managed file. Edit it in sirloinbh/project-standards scripts/
// Builds the backend test command with node's coverage flag in the right place (#1470). Vendored into the apps as .standards/coverage-command.mjs;
// called by reusable-app-ci.yml.
//   node .standards/coverage-command.mjs backend/package.json     prints the command, exit 1 when the test script has no `--test`
// `npm run test -w backend -- --experimental-test-coverage` puts the flag after the test file globs, where node:test treats it as one more argument
// and prints no coverage report ("no coverage numbers found" in every app). The flag has to come right after `--test`, and NODE_OPTIONS does not
// accept it, so the CI runs the script text with the flag inserted.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const FLAG = '--experimental-test-coverage';

/** The test script with the coverage flag after its first `--test`, or null when there is none (or it already has the flag). */
export function withCoverage(script) {
  if (typeof script !== 'string' || script.includes(FLAG)) return script ?? null;
  const match = /(^|\s)--test(?=\s|$)/.exec(script);
  if (!match) return null;
  const end = match.index + match[0].length;
  return `${script.slice(0, end)} ${FLAG}${script.slice(end)}`;
}

function main(file) {
  const script = JSON.parse(fs.readFileSync(file, 'utf8')).scripts?.test;
  const command = withCoverage(script);
  if (!command) {
    console.error(`coverage-command: ${file} has no test script with --test to add ${FLAG} to`);
    return 1;
  }
  console.log(command);
  return 0;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) process.exitCode = main(process.argv[2] ?? 'backend/package.json');
