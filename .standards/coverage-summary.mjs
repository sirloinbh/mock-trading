// Managed file. Edit it in sirloinbh/project-standards scripts/
// Test coverage numbers for the PR job summary, with an optional floor that fails CI (#1338).
// Vendored into the apps as .standards/coverage-summary.mjs; called by reusable-app-ci.yml.
//   node .standards/coverage-summary.mjs --label backend --format node   [--floor 70] [--input file]   (default input: stdin)
//   node .standards/coverage-summary.mjs --label frontend --format vitest --floor 70 --input frontend/coverage/coverage-summary.json
// `node` reads the report that `node --test --experimental-test-coverage` prints; `vitest` reads the json-summary file of Vitest's v8 provider.
// The numbers go to stdout and to the job summary file (GITHUB_STEP_SUMMARY). The exit code is 1 only when the line coverage is below the floor.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

/** Totals from the report node:test prints: the `all files` row of the coverage table, or null when there is none. */
export function parseNodeCoverage(text) {
  const row = /all files\s*\|\s*([\d.]+)\s*\|\s*([\d.]+)\s*\|\s*([\d.]+)/.exec(text);
  return row ? { lines: Number(row[1]), branches: Number(row[2]), functions: Number(row[3]) } : null;
}

/** Totals from a Vitest coverage-summary.json text, or null when it has no total. */
export function parseVitestCoverage(text) {
  const total = JSON.parse(text).total;
  return total ? { lines: total.lines.pct, branches: total.branches.pct, functions: total.functions.pct } : null;
}

/** Judges the numbers against a floor on the line coverage. A floor of 0 or less never fails. Returns { ok, message }. */
export function judge({ label, totals, floor = 0 }) {
  if (!totals) return floor > 0 ? { ok: false, message: `${label}: no coverage numbers found, so the floor of ${floor}% cannot be checked` } : { ok: true, message: `${label}: no coverage numbers found` };
  const line = `${label}: lines ${totals.lines}%, branches ${totals.branches}%, functions ${totals.functions}%`;
  if (floor > 0 && totals.lines < floor) return { ok: false, message: `${line} (line coverage is below the floor of ${floor}%)` };
  return { ok: true, message: floor > 0 ? `${line} (floor ${floor}%)` : line };
}

/** One Markdown row for the job summary. */
export function summaryRow({ label, totals, ok }) {
  return totals ? `| ${label} | ${totals.lines}% | ${totals.branches}% | ${totals.functions}% | ${ok ? 'pass' : 'below floor'} |` : `| ${label} | - | - | - | no numbers |`;
}

function arg(args, name, fallback) {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : fallback;
}

function main(args) {
  const label = arg(args, 'label', 'coverage');
  const format = arg(args, 'format', 'node');
  const floor = Number(arg(args, 'floor', '0')) || 0;
  const input = arg(args, 'input');
  const text = input ? (fs.existsSync(input) ? fs.readFileSync(input, 'utf8') : '') : fs.readFileSync(0, 'utf8');
  let totals = null;
  try {
    totals = text ? (format === 'vitest' ? parseVitestCoverage(text) : parseNodeCoverage(text)) : null;
  } catch {
    totals = null;
  }
  const { ok, message } = judge({ label, totals, floor });
  // The notice becomes an annotation of the job, which the daily metrics run reads through the API (#1338).
  console.log(`::${ok ? 'notice' : 'error'} title=Test coverage::${message}`);
  if (process.env.GITHUB_STEP_SUMMARY) {
    const header = fs.existsSync(process.env.GITHUB_STEP_SUMMARY) && fs.readFileSync(process.env.GITHUB_STEP_SUMMARY, 'utf8').includes('| Coverage |') ? '' : '| Coverage | Lines | Branches | Functions | Floor |\n|---|---|---|---|---|\n';
    fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${header}${summaryRow({ label, totals, ok })}\n`);
  }
  process.exitCode = ok ? 0 : 1;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main(process.argv.slice(2));
