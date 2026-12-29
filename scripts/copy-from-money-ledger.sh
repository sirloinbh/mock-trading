#!/bin/bash
# Copies the mock trading tables from the money-ledger database into mock-trading's, on the server (#12).
# The tables have the same columns in both apps (#8, #9, #10), so a data-only dump loads as it is.
# Usage, as ubuntu on the server:
#   bash scripts/copy-from-money-ledger.sh trading_dryrun   # a scratch database with the same schema first
#   bash scripts/copy-from-money-ledger.sh trading          # then the real one
# Every row is loaded as the owner: OWNER_USER_ID of the environment, or of /opt/mock-trading/.env. Without it nothing
# is copied (#160). Trades made in this app since the first copy would be lost, so a target that has orders is refused.
# Before the real run: take both backups (systemctl start money-backup.service trading-backup.service),
# stop trading-autodeploy.timer and `docker compose stop api web` here. It replaces every row of these
# tables in the target, in one transaction. docs/changes/12-money-ledger-data-copy.md has the full steps.
set -euo pipefail
target=$1
owner=${OWNER_USER_ID:-$(sed -n 's/^OWNER_USER_ID=//p' /opt/mock-trading/.env | tr -d "\"'\r")}
if [[ ! $owner =~ ^[A-Za-z0-9._:@-]+$ ]]; then
  echo "OWNER_USER_ID is empty or not a plain id: nothing was copied" >&2
  exit 1
fi
umask 077
dump=$(mktemp /tmp/mock-copy.XXXXXX.sql)
trap 'rm -f "$dump"' EXIT
cd /opt/money-ledger
docker compose exec -T db sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" --data-only --disable-triggers --no-owner  -t public.kakao_connection -t public.kakao_login_states -t public.kakao_commands -t public.mock_accounts -t public.mock_cash_flows -t public.mock_holdings -t public.mock_orders -t public.mock_positions -t public.mock_position_questions -t public.mock_snapshots -t public.securities -t public.security_prices -t public.fx_rates -t public.price_fetch_state -t public.price_api_calls -t public.krx_market_days -t public.krx_holidays -t public.krx_holiday_sync -t public.base_rates -t public.news_items -t public.daily_picks' > "$dump"
cd /opt/mock-trading
{
  # The default of user_id is this setting (migration 007), so rows of a dump without the column go to the owner.
  echo "SET app.user_id = '$owner';"
  cat <<'SQL'
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM mock_orders) THEN
    RAISE EXCEPTION 'this database already has mock orders; the copy would delete them';
  END IF;
END
$$;
TRUNCATE kakao_connection,kakao_login_states,kakao_commands,mock_accounts,mock_cash_flows,mock_holdings,mock_orders,mock_positions,mock_position_questions,mock_snapshots,securities,security_prices,fx_rates,price_fetch_state,price_api_calls,krx_market_days,krx_holidays,krx_holiday_sync,base_rates,news_items,daily_picks RESTART IDENTITY CASCADE;
SQL
  cat "$dump"
  cat <<'SQL'
-- One row of somebody else undoes the whole copy.
DO $$
DECLARE
  tbl text;
  wrong bigint;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'mock_accounts', 'mock_cash_flows', 'mock_holdings', 'mock_orders', 'mock_positions', 'mock_position_questions',
    'mock_snapshots', 'daily_picks'
  ] LOOP
    EXECUTE format('SELECT count(*) FROM public.%I WHERE user_id <> current_setting(''app.user_id'')', tbl) INTO wrong;
    IF wrong > 0 THEN
      RAISE EXCEPTION '% has % rows that are not the owner''s', tbl, wrong;
    END IF;
  END LOOP;
END
$$;
SQL
} | docker compose exec -T db sh -c "psql -U \"\$POSTGRES_USER\" -d $target -v ON_ERROR_STOP=1 -q -1 -f -" > /dev/null
echo "copied into $target"
