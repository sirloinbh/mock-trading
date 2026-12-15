-- Per-user data (#26, epic sirloinbh/project-standards#1321). Every table of a person's own data gets a user_id and a
-- row-level security policy: a request sees and writes only the rows of app.user_id, the user the API sets per connection.
--
-- The rows that exist today belong to the owner. Their id is the database setting app.owner_id, set once on the server
-- (ALTER DATABASE ... SET app.owner_id = '<shared-auth user id>'); this file fails, and changes nothing, when rows exist
-- and it is not set. The default of user_id is the connection's app.user_id, so an INSERT needs no change; the jobs and
-- the Kakao skill run as the owner (scopedPool with OWNER_USER_ID in server.ts).
--
-- Shared on purpose, no user_id: securities, security_prices, fx_rates, price_fetch_state, price_api_calls, krx_market_days,
-- krx_holidays, krx_holiday_sync, base_rates, news_items (public market data and news). Still single-owner and guarded in
-- the API until the next stage: kakao_connection, kakao_login_states, kakao_commands (one KakaoTalk connection).
DO $$
DECLARE
  owner text := nullif(current_setting('app.owner_id', true), '');
  tbl text;
  missing bigint;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'mock_accounts', 'mock_cash_flows', 'mock_holdings', 'mock_orders', 'mock_positions', 'mock_position_questions',
    'mock_snapshots', 'daily_picks', 'audit_log'
  ] LOOP
    EXECUTE format('ALTER TABLE %I ADD COLUMN IF NOT EXISTS user_id text', tbl);
    EXECUTE format('SELECT count(*) FROM %I WHERE user_id IS NULL', tbl) INTO missing;
    IF missing > 0 AND owner IS NULL THEN
      RAISE EXCEPTION 'app.owner_id is not set, but % has % rows to give to the owner', tbl, missing;
    END IF;
    EXECUTE format('UPDATE %I SET user_id = $1 WHERE user_id IS NULL', tbl) USING owner;
    EXECUTE format(
      'ALTER TABLE %I ALTER COLUMN user_id SET DEFAULT coalesce(nullif(current_setting(''app.user_id'', true), ''''), ''local'')',
      tbl);
    EXECUTE format('ALTER TABLE %I ALTER COLUMN user_id SET NOT NULL', tbl);
    EXECUTE format('CREATE INDEX IF NOT EXISTS %I ON %I (user_id)', tbl || '_user_id_idx', tbl);
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', tbl);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', tbl);
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I', tbl || '_user_isolation', tbl);
    EXECUTE format(
      'CREATE POLICY %I ON %I USING (user_id = current_setting(''app.user_id'', true)) WITH CHECK (user_id = current_setting(''app.user_id'', true))',
      tbl || '_user_isolation', tbl);
  END LOOP;
END
$$;

-- "One per person" keys now include the person: one open account for each user. daily_picks keeps one pick per day for
-- everyone: the daily pick job runs for the owner only until it is made multi-user (its ON CONFLICT names pick_date).
DROP INDEX IF EXISTS mock_accounts_one_open_idx;
CREATE UNIQUE INDEX IF NOT EXISTS mock_accounts_one_open_idx ON mock_accounts (user_id) WHERE closed_at IS NULL;
