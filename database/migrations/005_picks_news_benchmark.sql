-- News, daily picks and base rate tables (#9), the final state of money-ledger migrations 028, 040, 043 and 048.
-- Same table and column names, types, constraints and indexes as money-ledger, so the data copy (#12) maps one to
-- one. daily_picks has its two foreign keys (money-ledger 048). Safe to run again.
SET TIME ZONE 'Asia/Seoul';

-- #294 Bank of Korea base rate history, for the deposit comparison of the mock account return. Safe to re-run.
-- One row per day the source published a value (the days the rate was set or changed, or every day). The rate in
-- effect on a day is the latest row on or before it, so a change in the middle of a period applies from its day.
CREATE TABLE IF NOT EXISTS base_rates (
  effective_date date PRIMARY KEY,
  -- Annual percent, e.g. 2.5000.
  rate_pct numeric(7,4) NOT NULL CHECK (rate_pct >= 0 AND rate_pct < 100),
  source text NOT NULL CHECK (char_length(source) BETWEEN 1 AND 40),
  fetched_at timestamptz NOT NULL
);

-- #306 Economy news headlines from the Naver News search API, one row per article link (the daily pick, #308,
-- reads them). Headlines and short summaries only, never article bodies. Safe to re-run.

CREATE TABLE IF NOT EXISTS news_items (
  id bigserial PRIMARY KEY,
  link text NOT NULL UNIQUE,
  original_link text,
  title text NOT NULL,
  summary text NOT NULL DEFAULT '',
  publisher text,
  published_at timestamptz NOT NULL,
  query text NOT NULL,
  -- The service date (Asia/Seoul) the article was first stored on.
  fetched_date date NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (title <> '')
);

CREATE INDEX IF NOT EXISTS news_items_fetched_date_idx ON news_items (fetched_date, published_at DESC);

-- #308 The day's Claude pick: the news story it chose, its effect on the economy, the reasoning, and the Korean
-- security it predicts will rise. One pick per service date. order_id links the all-in buy to the pick, so every
-- trade shows the news behind it. Safe to re-run.

CREATE TABLE IF NOT EXISTS daily_picks (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  pick_date date NOT NULL UNIQUE,
  -- The stored headlines (news_items.id) the story is based on.
  news_item_ids bigint[] NOT NULL CHECK (cardinality(news_item_ids) > 0),
  story_title text NOT NULL CHECK (story_title <> ''),
  story_summary text NOT NULL,
  economic_effect text NOT NULL,
  reasoning text NOT NULL,
  -- Foreign keys to securities and mock_orders are added below (money-ledger 048). The run checks the security
  -- before it stores the pick.
  security_id bigint NOT NULL,
  model text NOT NULL,
  -- The API response as received (never the request headers or the key).
  raw_response jsonb NOT NULL,
  -- Filled once the all-in buy (#307) has been placed.
  order_id bigint,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS daily_picks_order_idx ON daily_picks (order_id) WHERE order_id IS NOT NULL;

-- No rows are ever deleted from securities or mock_orders, so existing data satisfies these keys.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'daily_picks_security_fk') THEN
    ALTER TABLE daily_picks
      ADD CONSTRAINT daily_picks_security_fk FOREIGN KEY (security_id) REFERENCES securities (id);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'daily_picks_order_fk') THEN
    ALTER TABLE daily_picks
      ADD CONSTRAINT daily_picks_order_fk FOREIGN KEY (order_id) REFERENCES mock_orders (id);
  END IF;
END
$$;
