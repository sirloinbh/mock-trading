-- Mock trading tables (#8): accounts, orders, holdings, positions, daily questions, snapshots and cash flows.
-- Copied as the final state of money-ledger migrations 005, 015, 018, 030, 041, 042, 046 and 052, with the same table
-- and column names, types, constraints and indexes, so the data copy (#12) maps one to one. None of these tables
-- pointed at a ledger or portfolio table, so no column or foreign key was dropped. Safe to run again.
SET TIME ZONE 'Asia/Seoul';

-- One open account at a time; closing it keeps its history.
CREATE TABLE IF NOT EXISTS mock_accounts (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  initial_cash_krw BIGINT NOT NULL,
  cash_krw BIGINT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  closed_at TIMESTAMPTZ,
  fee_rate NUMERIC(7, 6) NOT NULL DEFAULT 0,
  CONSTRAINT mock_accounts_cash_krw_check CHECK (cash_krw >= 0 AND cash_krw <= 1000000000000000),
  CONSTRAINT mock_accounts_closed_after_created_check CHECK (closed_at IS NULL OR closed_at >= created_at),
  CONSTRAINT mock_accounts_fee_rate_check CHECK (fee_rate >= 0 AND fee_rate < 0.01),
  CONSTRAINT mock_accounts_initial_cash_krw_check CHECK (initial_cash_krw >= 10000 AND initial_cash_krw <= 10000000000)
);

CREATE INDEX IF NOT EXISTS mock_accounts_closed_idx ON mock_accounts (closed_at DESC, id DESC) WHERE closed_at IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS mock_accounts_one_open_idx ON mock_accounts ((true)) WHERE closed_at IS NULL;

CREATE TABLE IF NOT EXISTS mock_cash_flows (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  account_id BIGINT NOT NULL,
  flow_date DATE NOT NULL,
  amount_krw BIGINT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT mock_cash_flows_account_fk FOREIGN KEY (account_id) REFERENCES mock_accounts (id),
  CONSTRAINT mock_cash_flows_amount_krw_check CHECK (amount_krw <> 0 AND abs(amount_krw) <= 1000000000000000)
);

CREATE INDEX IF NOT EXISTS mock_cash_flows_account_idx ON mock_cash_flows (account_id, flow_date);

CREATE TABLE IF NOT EXISTS mock_holdings (
  account_id BIGINT NOT NULL REFERENCES mock_accounts (id),
  security_id BIGINT NOT NULL REFERENCES securities (id),
  quantity NUMERIC(20, 8) NOT NULL,
  cost_krw BIGINT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT mock_holdings_pkey PRIMARY KEY (account_id, security_id),
  CONSTRAINT mock_holdings_cost_krw_check CHECK (cost_krw >= 0 AND cost_krw <= 1000000000000000),
  CONSTRAINT mock_holdings_quantity_check CHECK (quantity > 0 AND quantity = trunc(quantity))
);

CREATE TABLE IF NOT EXISTS mock_orders (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  account_id BIGINT NOT NULL REFERENCES mock_accounts (id),
  security_id BIGINT NOT NULL,
  request_key UUID NOT NULL UNIQUE,
  side TEXT NOT NULL,
  quantity NUMERIC(20, 8) NOT NULL,
  price NUMERIC(20, 4) NOT NULL,
  currency TEXT NOT NULL,
  price_date DATE NOT NULL,
  fx_rate NUMERIC(12, 4),
  fx_date DATE,
  amount_krw BIGINT NOT NULL,
  fee_krw BIGINT NOT NULL,
  cash_after_krw BIGINT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  tax_krw BIGINT NOT NULL DEFAULT 0,
  fill_source TEXT NOT NULL DEFAULT 'close',
  note TEXT,
  review_note TEXT,
  CONSTRAINT mock_orders_security_fkey FOREIGN KEY (security_id, currency) REFERENCES securities (id, currency),
  CONSTRAINT mock_orders_amount_krw_check CHECK (amount_krw >= 0 AND amount_krw <= 1000000000000000),
  CONSTRAINT mock_orders_cash_after_krw_check CHECK (cash_after_krw >= 0 AND cash_after_krw <= 1000000000000000),
  CONSTRAINT mock_orders_currency_check CHECK (currency IN ('KRW', 'USD')),
  CONSTRAINT mock_orders_fee_krw_check CHECK (fee_krw >= 0),
  CONSTRAINT mock_orders_fill_source_check CHECK (fill_source IN ('close', 'book')),
  CONSTRAINT mock_orders_fx_check CHECK ((currency = 'KRW') = (fx_rate IS NULL)),
  CONSTRAINT mock_orders_fx_date_check CHECK ((fx_rate IS NULL) = (fx_date IS NULL)),
  CONSTRAINT mock_orders_fx_rate_check CHECK (fx_rate > 0),
  CONSTRAINT mock_orders_krw_price_check CHECK (currency <> 'KRW' OR price = trunc(price)),
  CONSTRAINT mock_orders_note_check CHECK (note IS NULL OR (char_length(note) >= 1 AND char_length(note) <= 1000)),
  CONSTRAINT mock_orders_price_check CHECK (price > 0),
  CONSTRAINT mock_orders_quantity_check CHECK (quantity > 0 AND quantity = trunc(quantity)),
  CONSTRAINT mock_orders_review_note_check CHECK (
    review_note IS NULL OR (char_length(review_note) >= 1 AND char_length(review_note) <= 1000)
  ),
  CONSTRAINT mock_orders_side_check CHECK (side IN ('buy', 'sell')),
  CONSTRAINT mock_orders_tax_check CHECK (tax_krw >= 0)
);

CREATE INDEX IF NOT EXISTS mock_orders_account_idx ON mock_orders (account_id, created_at DESC, id DESC);

CREATE TABLE IF NOT EXISTS mock_positions (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  account_id BIGINT NOT NULL REFERENCES mock_accounts (id),
  security_id BIGINT NOT NULL REFERENCES securities (id),
  buy_order_id BIGINT NOT NULL UNIQUE REFERENCES mock_orders (id),
  sell_order_id BIGINT UNIQUE REFERENCES mock_orders (id),
  quantity NUMERIC(20, 8) NOT NULL,
  strategy TEXT NOT NULL DEFAULT 'undecided',
  strategy_chosen_at TIMESTAMPTZ,
  strategy_source TEXT,
  opened_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  closed_at TIMESTAMPTZ,
  exit_reason TEXT,
  net_gain_krw BIGINT,
  net_gain_pct NUMERIC(12, 2),
  carried_over_at TIMESTAMPTZ,
  CONSTRAINT mock_positions_closed_check CHECK ((closed_at IS NULL) = (sell_order_id IS NULL)),
  CONSTRAINT mock_positions_quantity_check CHECK (quantity > 0 AND quantity = trunc(quantity)),
  CONSTRAINT mock_positions_strategy_check CHECK (strategy IN ('undecided', 'day_trade', 'long_hold')),
  CONSTRAINT mock_positions_strategy_chosen_check CHECK (
    (strategy = 'undecided') = (strategy_chosen_at IS NULL AND strategy_source IS NULL)
  ),
  CONSTRAINT mock_positions_strategy_source_check CHECK (strategy_source IN ('web', 'kakao', 'auto'))
);

-- NOT VALID, as in money-ledger: rows closed before the exit columns existed need not satisfy it, and the data copy
-- (#12) may bring such rows. New and changed rows are checked.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'mock_positions_exit_check') THEN
    ALTER TABLE mock_positions ADD CONSTRAINT mock_positions_exit_check CHECK (
      (closed_at IS NULL) = (exit_reason IS NULL AND net_gain_krw IS NULL AND net_gain_pct IS NULL)
      AND (exit_reason IS NULL OR exit_reason IN ('take_profit', 'stop_loss', 'manual'))
    ) NOT VALID;
  END IF;
END
$$;

CREATE INDEX IF NOT EXISTS mock_positions_account_idx ON mock_positions (account_id, opened_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS mock_positions_open_idx ON mock_positions (account_id) WHERE closed_at IS NULL;

CREATE TABLE IF NOT EXISTS mock_position_questions (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  position_id BIGINT NOT NULL REFERENCES mock_positions (id),
  question_date DATE NOT NULL,
  status TEXT NOT NULL DEFAULT 'open',
  opened_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  answered_at TIMESTAMPTZ,
  answer_source TEXT,
  CONSTRAINT mock_position_questions_position_id_question_date_key UNIQUE (position_id, question_date),
  CONSTRAINT mock_position_questions_answer_source_check CHECK (answer_source IN ('web', 'kakao', 'auto')),
  CONSTRAINT mock_position_questions_status_check CHECK (
    status IN ('open', 'kept', 'sell_queued', 'sold', 'expired')
  )
);

CREATE INDEX IF NOT EXISTS mock_position_questions_day_idx ON mock_position_questions (question_date, status);

CREATE TABLE IF NOT EXISTS mock_snapshots (
  account_id BIGINT NOT NULL REFERENCES mock_accounts (id),
  snapshot_date DATE NOT NULL,
  cash_krw BIGINT NOT NULL,
  value_krw BIGINT NOT NULL,
  total_krw BIGINT NOT NULL,
  profit_krw BIGINT NOT NULL,
  return_pct NUMERIC(14, 2) NOT NULL,
  saved_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT mock_snapshots_pkey PRIMARY KEY (account_id, snapshot_date),
  CONSTRAINT mock_snapshots_cash_krw_check CHECK (cash_krw >= 0 AND cash_krw <= 1000000000000000),
  CONSTRAINT mock_snapshots_check CHECK (total_krw = cash_krw + value_krw),
  CONSTRAINT mock_snapshots_value_krw_check CHECK (value_krw >= 0)
);
