-- Per-user settings (#1327): the time zone, weight unit and currency each person chose. One row per user; a user who
-- has saved nothing reads the owner's defaults in the API, so no row is backfilled and existing behaviour does not
-- change. The table body is USER_SETTINGS_SQL of backend/src/standard/user-settings.ts; the rest is the same
-- row-level security as the tables of 007: a request sees and writes only the row of app.user_id.
CREATE TABLE IF NOT EXISTS user_settings (
  user_id text PRIMARY KEY,
  time_zone text NOT NULL,
  weight_unit text NOT NULL CHECK (weight_unit IN ('kg', 'lb')),
  currency text NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE user_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_settings FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS user_settings_user_isolation ON user_settings;
CREATE POLICY user_settings_user_isolation ON user_settings
  USING (user_id = current_setting('app.user_id', true))
  WITH CHECK (user_id = current_setting('app.user_id', true));
