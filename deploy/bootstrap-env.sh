#!/bin/bash
# Managed file. Edit it in sirloinbh/project-standards templates/app/deploy/
# Creates the server .env on the first deploy; deploy/remote-deploy.sh runs it only when .env is missing,
# so a server that already has a .env is untouched. The DB password is generated once and stays on the server.
# It writes no token and no SSM key: NODE_AUTH_TOKEN (private npm packages) and the SSM keys stay separate steps.
# An app with per-user data (features.userData) needs OWNER_USER_ID, the owner's shared-auth user id, before its API can start
# (#1906). It comes from the environment of the first deploy; without it nothing is created and the deploy stops here.
set -euo pipefail
cd "$(dirname "$0")/.."
umask 077
if [ "true" = true ] && [[ ! "${OWNER_USER_ID:-}" =~ ^[A-Za-z0-9_.:-]+$ ]]; then
  cat >&2 <<'EOF'
error: first deploy: OWNER_USER_ID is missing or not an id, so no .env was created.
It is the owner's user id in shared-auth. Any other app on this server has it:
  sudo grep -hs '^OWNER_USER_ID=' /opt/*/.env | sort -u
or ask shared-auth's database (docs/runbooks/deploy.md in sirloinbh/project-standards, section "First deploy").
Then start the first deploy by hand:
  cd /opt/mock-trading && OWNER_USER_ID=<id> bash deploy/remote-deploy.sh deploy origin/main
EOF
  exit 1
fi
{
  printf 'POSTGRES_DB=%s\n' 'trading'
  printf 'POSTGRES_USER=%s\n' 'trading'
  printf 'POSTGRES_PASSWORD=%s\n' "$(openssl rand -hex 24)"
  printf 'WEB_BIND=127.0.0.1\n'
  printf 'WEB_PORT=%s\n' '8113'
  if [ -n "${OWNER_USER_ID:-}" ]; then printf 'OWNER_USER_ID=%s\n' "$OWNER_USER_ID"; fi
} > .env
chmod 600 .env
echo "deploy: created .env with a new DB password"
