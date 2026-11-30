-- Shared price store (#8): securities, daily closes, USD/KRW rates, the KRX holiday calendar and the fetch bookkeeping.
-- Copied as the final state of money-ledger migrations 009, 012, 023, 024 and 047, with the same table and column
-- names, types, constraints and indexes, so the data copy (#12) maps one to one. Safe to run again.
SET TIME ZONE 'Asia/Seoul';

-- Korean securities come from the KRX daily trading data, US ones from the Tiingo ticker list.
CREATE TABLE IF NOT EXISTS securities (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  market TEXT NOT NULL,
  symbol TEXT NOT NULL,
  name TEXT,
  kind TEXT NOT NULL,
  currency TEXT NOT NULL,
  active BOOLEAN NOT NULL DEFAULT true,
  viewed_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  krx_last_seen DATE,
  CONSTRAINT securities_symbol_key UNIQUE (currency, symbol),
  -- The (id, currency) pair lets a table that stores a currency point at the security's own currency.
  CONSTRAINT securities_id_currency_key UNIQUE (id, currency),
  CONSTRAINT securities_currency_check CHECK (currency IN ('KRW', 'USD')),
  CONSTRAINT securities_kind_check CHECK (kind IN ('stock', 'etf')),
  CONSTRAINT securities_market_check CHECK (market IN ('KOSPI', 'KOSDAQ', 'KRX_ETF', 'NYSE', 'NASDAQ', 'NYSE_ARCA')),
  CONSTRAINT securities_market_currency_check CHECK (
    (currency = 'KRW') = (market IN ('KOSPI', 'KOSDAQ', 'KRX_ETF'))
  ),
  CONSTRAINT securities_name_check CHECK (name IS NULL OR (char_length(name) >= 1 AND char_length(name) <= 200)),
  CONSTRAINT securities_symbol_check CHECK (symbol ~ '^[0-9A-Z][0-9A-Z.-]{0,15}$')
);

CREATE INDEX IF NOT EXISTS securities_viewed_idx ON securities (viewed_at) WHERE viewed_at IS NOT NULL;

CREATE TABLE IF NOT EXISTS security_prices (
  security_id BIGINT NOT NULL,
  trade_date DATE NOT NULL,
  close NUMERIC(20, 4) NOT NULL,
  currency TEXT NOT NULL,
  source TEXT NOT NULL,
  fetched_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT security_prices_pkey PRIMARY KEY (security_id, trade_date),
  CONSTRAINT security_prices_security_fkey FOREIGN KEY (security_id, currency) REFERENCES securities (id, currency),
  CONSTRAINT security_prices_close_check CHECK (close > 0),
  CONSTRAINT security_prices_currency_check CHECK (currency IN ('KRW', 'USD')),
  CONSTRAINT security_prices_krw_whole_check CHECK (currency <> 'KRW' OR close = trunc(close)),
  CONSTRAINT security_prices_source_check CHECK (char_length(source) >= 1 AND char_length(source) <= 40)
);

CREATE TABLE IF NOT EXISTS fx_rates (
  currency TEXT NOT NULL,
  rate_date DATE NOT NULL,
  fx_rate NUMERIC(12, 4) NOT NULL,
  source TEXT NOT NULL,
  fetched_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT fx_rates_pkey PRIMARY KEY (currency, rate_date),
  CONSTRAINT fx_rates_currency_check CHECK (currency = 'USD'),
  CONSTRAINT fx_rates_fx_rate_check CHECK (fx_rate > 0),
  CONSTRAINT fx_rates_source_check CHECK (char_length(source) >= 1 AND char_length(source) <= 40)
);

-- What each source has checked: one row per source and scope.
CREATE TABLE IF NOT EXISTS price_fetch_state (
  source TEXT NOT NULL,
  scope TEXT NOT NULL,
  checked_through DATE,
  last_attempt_at TIMESTAMPTZ,
  last_success_at TIMESTAMPTZ,
  last_error TEXT,
  not_found BOOLEAN NOT NULL DEFAULT false,
  CONSTRAINT price_fetch_state_pkey PRIMARY KEY (source, scope),
  CONSTRAINT price_fetch_state_last_error_check CHECK (last_error IS NULL OR char_length(last_error) <= 500),
  CONSTRAINT price_fetch_state_scope_check CHECK (char_length(scope) >= 1 AND char_length(scope) <= 40),
  CONSTRAINT price_fetch_state_source_check CHECK (char_length(source) >= 1 AND char_length(source) <= 40)
);

-- Calls to a rate-limited source, for the hourly limit.
CREATE TABLE IF NOT EXISTS price_api_calls (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  source TEXT NOT NULL,
  called_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT price_api_calls_source_check CHECK (char_length(source) >= 1 AND char_length(source) <= 40)
);

CREATE INDEX IF NOT EXISTS price_api_calls_recent_idx ON price_api_calls (source, called_at);

-- The days each KRX market had data, used to mark a security that left the data inactive.
CREATE TABLE IF NOT EXISTS krx_market_days (
  market TEXT NOT NULL,
  trade_date DATE NOT NULL,
  CONSTRAINT krx_market_days_pkey PRIMARY KEY (market, trade_date),
  CONSTRAINT krx_market_days_market_check CHECK (market IN ('KOSPI', 'KOSDAQ', 'KRX_ETF'))
);

-- The KRX holiday calendar and when it was last read from KIS.
CREATE TABLE IF NOT EXISTS krx_holidays (
  holiday_date DATE PRIMARY KEY,
  name TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT 'manual',
  CONSTRAINT krx_holidays_source_check CHECK (source IN ('manual', 'rule', 'kis'))
);

CREATE TABLE IF NOT EXISTS krx_holiday_sync (
  id BOOLEAN NOT NULL DEFAULT true PRIMARY KEY,
  synced_at TIMESTAMPTZ NOT NULL,
  covered_through DATE NOT NULL,
  CONSTRAINT krx_holiday_sync_id_check CHECK (id)
);

-- Closing days known in advance. The holiday queue adds the rule closures and the KIS calendar later.
INSERT INTO krx_holidays (holiday_date, name) VALUES
  ('2026-12-25', 'Christmas Day'),
  ('2026-12-31', 'Year-end market closure'),
  ('2027-01-01', 'New Year''s Day')
ON CONFLICT DO NOTHING;
