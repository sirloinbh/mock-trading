# #12 The mock trading data moves from money-ledger

## Why

The owner chose to move the data rather than start empty (2026-11-30). The mock trading code and tables now live here (#8–#11), and the app is deployed (#13). The tables have the same columns as money-ledger's, so a data-only dump loads unchanged.

## What was copied

There are 21 tables:

- **Mock trading:** `mock_accounts`, `mock_cash_flows`, `mock_holdings`, `mock_orders`, `mock_positions`, `mock_position_questions`, `mock_snapshots`.
- **Prices:** `securities`, `security_prices`, `fx_rates`, `price_fetch_state`, `price_api_calls`, `krx_market_days`, `krx_holidays`, `krx_holiday_sync`.
- **Picks and news:** `base_rates`, `news_items`, `daily_picks`.
- **Kakao:** `kakao_connection`, `kakao_login_states`, `kakao_commands`.

The securities and price tables come along because orders, holdings and positions refer to securities by id. Ids are kept, and each id counter continues after the copied rows.

Row counts on 2026-11-30, the same in both databases after the copy:

| Table               | Rows   |
| ------------------- | ------ |
| `mock_accounts`     | 1      |
| `mock_snapshots`    | 10     |
| `securities`        | 15,618 |
| `security_prices`   | 54,842 |
| `fx_rates`          | 14     |
| `price_fetch_state` | 6      |
| `krx_market_days`   | 42     |
| `krx_holidays`      | 5      |
| every other table   | 0      |

## Steps run on the server

1. Dry run. A scratch database `trading_dryrun` was created with the schema of `trading`, then `bash scripts/copy-from-money-ledger.sh trading_dryrun` ran. Every count matched money-ledger, and every id counter was at or above the largest id. The scratch database was dropped.
2. Backups: `money-backup.service` and `trading-backup.service`. Both succeeded and were uploaded to S3.
3. `trading-autodeploy.timer` was stopped and `docker compose stop api web` was run in `/opt/mock-trading`.
4. `bash scripts/copy-from-money-ledger.sh trading`. One transaction empties the 21 tables and loads the dump.
5. The counts were checked against money-ledger, then the API and web were started and the timer was turned back on. Health answered 200.

## What follows

- money-ledger still runs its own mock jobs until its removal cards (money-ledger#383–#385, open on 2026-12-30). Rows it writes after 2026-11-30 are not here, and they stay behind: this app has its own trades now, and a second copy would replace them.
- **Do not run the copy into `trading` again.** Since #160 the script loads every row as the owner (`OWNER_USER_ID`), copies nothing without it, and refuses a database that already has mock orders.
- `scripts/copy-from-money-ledger.sh` stays until money-ledger#385 is done: it can fill a scratch database, and its table list serves the final export. Delete it after that.
