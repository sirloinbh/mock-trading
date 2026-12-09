// Managed file. Edit it in sirloinbh/project-standards scripts/
// Warns about migration statements that lock a big table or only work on an empty one (#1341). Vendored into the apps as .standards/migration-lint.mjs;
// called by reusable-app-ci.yml on pull requests for the migration files the PR changes. It only warns: the exit code is always 0.
//   node .standards/migration-lint.mjs file1.sql file2.sql ...      (default: every file in database/migrations)
// Rules and the safe patterns: docs/conventions/database.md section 9.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// One left-to-right pass, so a quote inside a comment (-- it's) and a comment marker inside a string or a quoted name stay what they are (#1570).
// Alternatives: dollar-quoted body, string literal, quoted name (kept as it is), line comment, block comment.
const SKIP = /\$([A-Za-z_]*)\$[\s\S]*?\$\1\$|'(?:[^']|'')*'|("(?:[^"]|"")*")|--[^\n]*|\/\*[\s\S]*?\*\//g;

/** SQL without comments, string literals and dollar-quoted bodies, split into statements. */
export function statements(sql) {
  const plain = sql.replace(SKIP, (match, _tag, quoted) => (quoted ?? (match.startsWith('--') || match.startsWith('/*') ? ' ' : "''")));
  return plain.split(';').map((s) => s.replace(/\s+/g, ' ').trim()).filter(Boolean);
}

const VOLATILE = /\b(random|gen_random_uuid|uuid_generate_v\d|clock_timestamp|nextval|timeofday)\s*\(/i;
const NAME = '(?:"[^"]+"|[\\w.]+)';

/** Warnings for one migration file's text: [{ statement, message }]. */
export function lint(sql) {
  const all = statements(sql);
  const created = new Set(all.map((s) => new RegExp(`^CREATE (?:UNLOGGED )?TABLE (?:IF NOT EXISTS )?(${NAME})`, 'i').exec(s)?.[1]?.toLowerCase()).filter(Boolean));
  const out = [];
  const warn = (statement, message) => out.push({ statement: statement.slice(0, 90), message });
  for (const s of all) {
    const index = new RegExp(`^CREATE (?:UNIQUE )?INDEX (?!CONCURRENTLY)(?:IF NOT EXISTS )?(?:${NAME} )?ON (?:ONLY )?(${NAME})`, 'i').exec(s);
    if (index && !created.has(index[1].toLowerCase())) warn(s, `CREATE INDEX on the existing table ${index[1]} blocks writes while it builds. On a large table build it by hand with CONCURRENTLY as its own deploy step (the runner cannot run CONCURRENTLY)`);
    const alter = new RegExp(`^ALTER TABLE (?:ONLY )?(?:IF EXISTS )?(${NAME})`, 'i').exec(s);
    if (!alter || created.has(alter[1].toLowerCase())) continue;
    if (/\bADD (?:COLUMN )?(?:IF NOT EXISTS )?\S+ [^,]*\bNOT NULL\b/i.test(s) && !/\bDEFAULT\b/i.test(s)) warn(s, 'ADD COLUMN ... NOT NULL without DEFAULT fails on a table that has rows. Add a DEFAULT, or add the column nullable, fill it, then SET NOT NULL in a later file');
    if (/\bADD (?:COLUMN )?(?:IF NOT EXISTS )?\S+ [^,]*\bDEFAULT\b[^,]*/i.test(s) && VOLATILE.test(s)) warn(s, 'a volatile DEFAULT (random, uuid, nextval) rewrites the whole table');
    if (/\bALTER (?:COLUMN )?\S+ (?:SET DATA )?TYPE\b/i.test(s)) warn(s, 'ALTER COLUMN ... TYPE can rewrite the table and blocks reads and writes while it runs');
    if (/\bADD CONSTRAINT\b[^;]*\b(?:FOREIGN KEY|CHECK)\b/i.test(s) && !/\bNOT VALID\b/i.test(s)) warn(s, 'ADD CONSTRAINT scans the table under a lock. Add it NOT VALID, then VALIDATE CONSTRAINT in a later file');
    if (/\bALTER (?:COLUMN )?\S+ SET NOT NULL\b/i.test(s)) warn(s, 'SET NOT NULL scans the whole table under a lock');
  }
  for (const s of all) if (/^LOCK TABLE\b/i.test(s)) warn(s, 'LOCK TABLE blocks other sessions until the transaction ends');
  return out;
}

function main(files) {
  const list = files.length ? files : fs.existsSync('database/migrations') ? fs.readdirSync('database/migrations').filter((f) => f.endsWith('.sql')).map((f) => path.join('database/migrations', f)) : [];
  let count = 0;
  for (const file of list.filter((f) => f.endsWith('.sql') && fs.existsSync(f))) {
    for (const { statement, message } of lint(fs.readFileSync(file, 'utf8'))) {
      count += 1;
      console.log(`::warning file=${file},title=Migration::${message}. Statement: ${statement}`);
    }
  }
  console.log(`migration-lint: ${count} warning(s) in ${list.length} file(s)`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main(process.argv.slice(2));
