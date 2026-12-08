# #89 Fix the broken relative links in the deployment and backup docs

## Why

`docs/deployment.md` and `docs/backup-restore.md` linked to `../server-proxy.md`, `../logging.md` and `../audit-log.md`. They were copied from money-ledger, and those files are not in this repo, so every link was a 404.

## Changes

| File                     | Change                                                                                                   |
| ------------------------ | -------------------------------------------------------------------------------------------------------- |
| `docs/deployment.md`     | The `server-proxy.md` and `logging.md` links (with their anchors) point to the docs in project-standards |
| `docs/backup-restore.md` | The `audit-log.md` link points to the doc in project-standards                                           |

## Notes

Docs only; no code or behavior changes. Checked with a script that resolves every relative Markdown link in the repo. The two placeholders in `docs/daily/README.md` belong to a centrally managed file and stay.
