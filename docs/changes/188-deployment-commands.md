# #188 Deployment runbook: only commands that work

Issue: https://github.com/sirloinbh/mock-trading/issues/188

`docs/deployment.md` was an old copy of the central runbook. It gave a rollback command (`./scripts/deploy.ps1`) and an `infrastructure/` folder that this repo does not have.

## Changes

- Sections 1, 2, 3, 4-1, 6 and 7 and the `.env` table come from the corrected central runbook (sirloinbh/project-standards#1881): deploy and rollback run `deploy/remote-deploy.sh` on the server, and server setup links to shared-aws-infrastructure.
- The text now says that a rollback pauses the auto deploy until the next commit on main, that port 443 is open to everyone, and that AWS deletes automatic snapshots together with the instance.
- The value summary no longer lists an AWS profile and an SSH key for this app. The server is shared, and both are described in shared-aws-infrastructure.

## Decisions

- Section 4-2 (rate limits) stays as it is: #186 corrected it here, and the central text is older.
- Four statements in section 3 differ from the central text, because the scripts do something else: there is no `cloud-init` wait, images are pulled before they are built, the start waits up to 180 seconds and then checks health up to 10 times, and `npm run standards:check` (not `npm run check`) warns on a short healthcheck interval.

## Check

- A script compared every `deploy/`, `scripts/` and `docs/` path and every `npm run` name in the document with the repo, and every section number with `docs/operations.md` in shared-aws-infrastructure. The two files of project-standards that section 5 names are now links.
- Prettier on the two changed files. No code changed, so no app test was run on the PC; CI runs them.
- The deploy and rollback commands were read in the script, not run on the server.
