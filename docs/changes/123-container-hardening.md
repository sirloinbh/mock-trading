# #123 Harden the mock-trading containers

Issue: https://github.com/sirloinbh/mock-trading/issues/123 (card: sirloinbh/shared-security#32)

## Changes

`compose.yaml`: api and web run with a read-only root filesystem (tmpfs for `/tmp`; web also `/var/cache/nginx` and `/run`), `cap_drop: [ALL]` (web adds CHOWN, SETUID, SETGID, NET_BIND_SERVICE; db adds CHOWN, DAC_OVERRIDE, FOWNER, SETUID, SETGID) and `no-new-privileges` on db, api and web. Postgres keeps a writable root filesystem. Same as study-log#749 (pilot, verified on the server: ReadonlyRootfs, CapDrop, health 200, no restarts, a backup run).

## Verification

- CI (docker build, tests). Runtime checks on the server after the deploy: `docker inspect`, health 200, logs, one backup run.

## Rollback

Revert the commit and let autodeploy redeploy, or remove the keys and run `bash deploy/remote-deploy.sh`.
