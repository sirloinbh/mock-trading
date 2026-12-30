<!-- Managed file. Edit it in sirloinbh/project-standards templates/app/ -->
# Mock Trading Project Instructions

A personal service for practicing investment decisions with mock trades, daily picks, news and return comparison, with Kakao alerts. There is one user (me); sign-in is the shared owner-only sign-in. Moved out of money-ledger (#1226).

This file holds the instructions shared by all apps. **Always read and follow [AGENTS.project.md](AGENTS.project.md) as well**; it has the rules that apply only to this project (domain rules, extra verification commands, project-specific skills). If the two files differ, AGENTS.project.md wins.

## Implementation procedure

For requests to add, change, or refactor features, or to change settings, docs, or skills, read and apply [std-implementation](skills/std-implementation/SKILL.md). To split requirements into issues and choose the next task, follow [std-backlog](skills/std-backlog/SKILL.md). To write issues, branches, commits, and PRs, follow [std-git-writing](skills/std-git-writing/SKILL.md); to review a PR, follow [std-code-review](skills/std-code-review/SKILL.md). Write explanations to the user in English, as [std-communication](skills/std-communication/SKILL.md) says. Keep progress, decisions, and next steps in md files (`docs/daily/`, `docs/changes/`), not in the chat or memory, as [std-session-notes](skills/std-session-notes/SKILL.md) says; at the start of a session, read the latest `docs/daily/` file first.

1. Register an issue in `sirloinbh/mock-trading`. If the user named an existing issue, reuse it.
2. Create a work branch that contains the issue number: `<type>/<issue-number>-<slug>`.
3. Write the implementation or fix together with the relevant tests, and include a `docs/changes/<issue-number>-<slug>.md` change record in each commit.
4. Run `npm run check` before committing and before creating or updating a PR. Record the results in the docs and the PR.
5. Review and merge your own PR as std-code-review section 8 says: review it 1 or 2 times (more only while blocking findings remain), fix findings on the same branch, register a new issue for any big problem outside the PR, then merge with `pr merge --merge` once CI is green (user decision, 2026-11-15, #591). This applies even though merging to main is a production deploy. If "Check before merging" has an item for the user, do not merge; ask. No force-push and no direct push to main. [AGENTS.project.md](AGENTS.project.md) may add stricter rules, and it wins.

Answering questions, giving recommendations, and read-only investigation do not create an issue or a branch. For rules the requirements do not set (aggregation method, policy, scope), confirm with the user along with a recommendation, and record the answer in an issue comment.

## Project baseline

- Tech: React + Vite + TypeScript, Express + pg + Zod, PostgreSQL 17, npm workspaces, Docker Compose, GitHub Actions. Node 24.21.0 / npm 11.19.0.
- Ports (bound to 127.0.0.1): web 8113, API 3113, Vite 5213, host DB 15413, e2e API 3213, e2e web 5313. The ports come from the central registry (`registry/projects.json` in `sirloinbh/project-standards`). To change them, open an issue in the central repo.
- DB name: `trading`, test DB: `trading_test`.
- Dates use `YYYY-MM-DD`, and the service time zone is `Asia/Seoul`.
- Do not commit `.env`, auth tokens, real backups, or Terraform state, and do not record them in docs, PRs, or logs.
- Do not overwrite user changes. Stage only the files you need, by name.
- **Install npm packages only with install scripts off and an exact version.** `npm ci` and `npm install --ignore-scripts` (lockfile only), `npm run <script>`, `npm ls`, and `npm view` are allowed. Add a package or change its version with `npm install --ignore-scripts --save-exact <package>@<version>`, only after the checks of the [dependency policy](https://github.com/sirloinbh/project-standards/blob/main/docs/dependency-policy.md) (exact version, at least 14 days old, no install scripts, official publisher), and record them in the issue; a package outside what the user already approved needs the user's approval there. Removing or updating packages (`npm uninstall`, `npm update`) and `npx`, `npm exec`, pnpm, yarn or bun need the user's reconfirmation.
- Do GitHub remote work with the `scripts/gh-project.ps1` wrapper for the personal account `sirloinbh`. Do not make remote changes with the default work account `gh`.
- This repository is the only source and the only deploy repository (ADR-0022): do not push directly to `main`; it changes only through PRs. AWS infrastructure is managed in the shared repo `sirloinbh/shared-aws-infrastructure`.

## Centrally managed files

- Files whose first line says "Managed file" (older files: "중앙 관리 파일") and files listed in `.standards/manifest.json` are managed by `sirloinbh/project-standards`. If you edit them directly in this repo, the CI `standards-check` fails. Raise the change in the central repo with an issue and a PR.
- In files that have a `# --- project ---` line, such as `.gitignore` and `.prettierignore`, this project may edit only below that line.

## Skills and docs

- Shared skills (centrally managed): [std-implementation](skills/std-implementation/SKILL.md), [std-testing](skills/std-testing/SKILL.md), [std-foundation](skills/std-foundation/SKILL.md), [std-backlog](skills/std-backlog/SKILL.md), [std-git-writing](skills/std-git-writing/SKILL.md), [std-communication](skills/std-communication/SKILL.md), [std-session-notes](skills/std-session-notes/SKILL.md), [std-code-review](skills/std-code-review/SKILL.md), [std-ux-audit](skills/std-ux-audit/SKILL.md) (UX and accessibility audits).
- Code structure (backend layers, transactions, errors, frontend feature folders, query keys, tests per layer): the [engineering handbook](https://github.com/sirloinbh/project-standards/blob/main/docs/engineering-handbook.md). Follow it for new code.
- Project-specific skills are the folders under `skills/` whose names do not start with `std-`; they are listed in [AGENTS.project.md](AGENTS.project.md).
- Path-specific rules are in `.claude/rules/`: `database.md` (migrations, DB tests), `backend.md` (server validation, transactions), `frontend.md` (browser check sizes), `docs-and-skills.md` (skill copies, docs checks). Claude Code loads each one when it works on matching files; other agents read the matching file before changing those paths.
- Work records: `docs/changes/`. Daily summaries: `docs/daily/YYYY-MM-DD.md` (the list is in `docs/daily/README.md`). Latest next steps: `docs/next-steps/README.md`.

## Verification commands

- Everything: `npm run check`.
- Do not mark the command of a tool that is not installed yet as runnable.
