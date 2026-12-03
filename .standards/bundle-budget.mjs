// Managed file. Edit it in sirloinbh/project-standards scripts/
// Bundle size budget for an app's built frontend (#1342). Vendored into the apps as .standards/bundle-budget.mjs; called by reusable-app-ci.yml.
//   node .standards/bundle-budget.mjs --dist frontend/dist --entry-kb 150 --total-kb 400
// The entry chunk is the module script that dist/index.html loads; the total is every .js file in the dist folder. Sizes are gzip, in KiB.
// A budget of 0 (or none) only reports. A chunk over its budget exits 1 with a message that points to route-level code splitting.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';

const gzipKb = (buffer) => Math.round((zlib.gzipSync(buffer).length / 1024) * 10) / 10;

function jsFiles(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? jsFiles(path.join(dir, e.name)) : e.name.endsWith('.js') ? [path.join(dir, e.name)] : []));
}

/** The path (relative to dist) of the module script index.html loads, or null. */
export function entryScript(html) {
  const tag = /<script\b[^>]*\btype="module"[^>]*>/i.exec(html);
  const src = tag && /\bsrc="([^"]+)"/i.exec(tag[0]);
  return src ? src[1].replace(/^\.?\//, '') : null;
}

/** { entryKb, totalKb, entry } for a built dist folder. */
export function measure(dist) {
  const html = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
  const entry = entryScript(html);
  const entryPath = entry ? path.join(dist, entry) : null;
  const entryKb = entryPath && fs.existsSync(entryPath) ? gzipKb(fs.readFileSync(entryPath)) : null;
  const totalKb = Math.round(jsFiles(dist).reduce((sum, f) => sum + gzipKb(fs.readFileSync(f)), 0) * 10) / 10;
  return { entry, entryKb, totalKb };
}

/** Problems against the budgets (KiB gzip). A budget of 0 or less is not checked. */
export function overBudget({ entryKb, totalKb }, { entryBudget = 0, totalBudget = 0 }) {
  const problems = [];
  if (entryBudget > 0 && entryKb !== null && entryKb > entryBudget) problems.push(`the entry chunk is ${entryKb} KiB gzip, over its budget of ${entryBudget} KiB`);
  if (totalBudget > 0 && totalKb > totalBudget) problems.push(`the JavaScript total is ${totalKb} KiB gzip, over its budget of ${totalBudget} KiB`);
  return problems;
}

/** The job summary table. */
export function summaryTable({ entryKb, totalKb }, { entryBudget = 0, totalBudget = 0 }) {
  const budget = (n) => (n > 0 ? `${n} KiB` : 'not set');
  return `| Bundle (gzip) | Size | Budget |\n|---|---|---|\n| Entry chunk | ${entryKb ?? '-'} KiB | ${budget(entryBudget)} |\n| JavaScript total | ${totalKb} KiB | ${budget(totalBudget)} |\n`;
}

function arg(args, name, fallback) {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : fallback;
}

function main(args) {
  const dist = arg(args, 'dist', 'frontend/dist');
  const budgets = { entryBudget: Number(arg(args, 'entry-kb', '0')) || 0, totalBudget: Number(arg(args, 'total-kb', '0')) || 0 };
  if (!fs.existsSync(path.join(dist, 'index.html'))) {
    console.log(`bundle-budget: ${dist}/index.html not found, nothing to measure`);
    return;
  }
  const sizes = measure(dist);
  const table = summaryTable(sizes, budgets);
  console.log(table);
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${table}\n`);
  const problems = overBudget(sizes, budgets);
  for (const p of problems) console.log(`::error title=Bundle budget::${p}. Split the heavy route with a lazy import (route-level code splitting, docs/conventions/performance.md) or raise the budget in the registry with a reason.`);
  process.exitCode = problems.length ? 1 : 0;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main(process.argv.slice(2));
