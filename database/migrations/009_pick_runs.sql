-- The state of the day's pick run (#155) and the cited headlines on the pick itself (#141). Only adds; no stored row is
-- changed. Safe to run again.

-- One row per person and service date: why there is no pick, or why it is not bought yet. The jobs overwrite it as the
-- day goes on. It is bookkeeping, so it is not in the in-app backup.
CREATE TABLE IF NOT EXISTS pick_runs (
  user_id text NOT NULL DEFAULT coalesce(nullif(current_setting('app.user_id', true), ''), 'local'),
  pick_date date NOT NULL,
  status text NOT NULL CHECK (status IN (
    'market_closed', 'skipped_open_position', 'no_news', 'no_valid_pick', 'picked',
    'buy_skipped_open_position', 'buy_failed', 'bought')),
  -- What went wrong, in words for the card; only for no_valid_pick and buy_failed.
  reason text,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, pick_date)
);

ALTER TABLE pick_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE pick_runs FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS pick_runs_user_isolation ON pick_runs;
CREATE POLICY pick_runs_user_isolation ON pick_runs
  USING (user_id = current_setting('app.user_id', true))
  WITH CHECK (user_id = current_setting('app.user_id', true));

-- The headlines a pick cites, as [{id, title, link, publisher}], newest first. news_items ids mean nothing in another
-- database, so a restored pick reads these. NULL on picks stored before this file: those still read news_items.
ALTER TABLE daily_picks ADD COLUMN IF NOT EXISTS news jsonb;
