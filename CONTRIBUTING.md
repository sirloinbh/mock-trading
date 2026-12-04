<!-- Managed file. Edit it in sirloinbh/project-standards templates/app/ -->
# Contributing to Mock Trading

How to build, run and change this app. The product description is in [README.md](README.md).

## Development baseline

Node.js **24.21.0**, npm **11.19.0**. The common rules come from the central repo [sirloinbh/project-standards](https://github.com/sirloinbh/project-standards), and the centrally managed files in this repo change only through sync PRs.

| Command | What it does |
|---|---|
| `npm ci` | Install dependencies (`.npmrc` blocks install scripts) |
| `npm run check` | Format, lint, contract copy, skill copy, types, tests, build |
| `npm run standards:check` | Check the centrally managed files and the registry values |
| `npm run test:e2e` | Playwright browser checks (needs a test DB) |
| `npm run db:migrate` | Apply DB migrations |
| `npm run openapi` | Regenerate `docs/openapi.json` after changing the API |

## Ports (central registry slot 13)

| Use | Port |
|---|---|
| Web (Docker) | 8113 |
| API | 3113 |
| Vite dev server | 5213 |
| DB (host) | 15413 |
| e2e API / web | 3213 / 5313 |

## Repo layout

The repo `mock-trading` is the only source and the only deploy repository (ADR-0022); `main` changes only through PRs.

## Work procedure

The procedure for people and agents (issue, branch, commit, PR, review, merge) is in [AGENTS.md](AGENTS.md) and [AGENTS.project.md](AGENTS.project.md).

## Docs

- [Deployment and operations](https://github.com/sirloinbh/project-standards/blob/main/docs/runbooks/deploy.md) and [Backup and restore](https://github.com/sirloinbh/project-standards/blob/main/docs/runbooks/backup-restore.md), the central runbooks (an app keeps its own copy as `docs/deployment.md` and `docs/backup-restore.md` once it has been deployed)
- [Daily log](docs/daily/README.md), [Next steps](docs/next-steps/README.md)
- [DB migrations](database/README.md)
