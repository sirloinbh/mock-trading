-- The Level menu tables (project-standards ADR-0032 section 8, #1268). The app copies this file unchanged into its next
-- migration, database/migrations/NNN_level_tables.sql; backend/test/standard-level.test.ts checks that the copy matches.
-- Values are numeric so decimals (km, minutes per km) and large integers (KRW) both fit. Status is never stored.

CREATE TABLE IF NOT EXISTS goal_settings (
  id smallint PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  lv0_start date NOT NULL,
  lv1_start date NOT NULL CHECK (lv1_start > lv0_start),
  fixed_on date
);

CREATE TABLE IF NOT EXISTS goal_metrics (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  key text NOT NULL UNIQUE CHECK (key ~ '^[a-z][a-z0-9_]{0,39}$'),
  label text NOT NULL CHECK (length(label) BETWEEN 1 AND 80),
  kind text NOT NULL CHECK (kind IN ('curve', 'hold', 'milestone')),
  direction text NOT NULL DEFAULT 'up' CHECK (direction IN ('up', 'down')),
  unit text NOT NULL DEFAULT '' CHECK (length(unit) <= 20),
  rounding_unit numeric CHECK (rounding_unit > 0),
  curve text CHECK (curve IN ('log', 'linear', 'exponential', 'geometric', 'table')),
  baseline numeric,
  final_value numeric,
  band_min numeric,
  band_max numeric,
  table_values jsonb CHECK (table_values IS NULL OR jsonb_typeof(table_values) = 'array'),
  items jsonb NOT NULL DEFAULT '[]' CHECK (jsonb_typeof(items) = 'array'),
  position integer NOT NULL DEFAULT 0,
  CHECK (kind <> 'curve' OR curve IS NOT NULL),
  CHECK (kind <> 'hold' OR (band_min IS NOT NULL AND band_max IS NOT NULL AND band_min <= band_max))
);

CREATE TABLE IF NOT EXISTS level_plans (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  version integer NOT NULL CHECK (version >= 1),
  metric_id bigint NOT NULL REFERENCES goal_metrics (id) ON DELETE CASCADE,
  level smallint NOT NULL CHECK (level BETWEEN 0 AND 11),
  start_date date NOT NULL,
  end_date date NOT NULL CHECK (end_date > start_date),
  target numeric,
  items jsonb NOT NULL DEFAULT '[]' CHECK (jsonb_typeof(items) = 'array'),
  UNIQUE (version, metric_id, level)
);

CREATE TABLE IF NOT EXISTS level_results (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  metric_id bigint NOT NULL REFERENCES goal_metrics (id) ON DELETE CASCADE,
  level smallint NOT NULL CHECK (level BETWEEN 0 AND 11),
  value numeric NOT NULL,
  item_key text,
  measured_on date NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS level_results_metric_level_idx ON level_results (metric_id, level, measured_on);

CREATE TABLE IF NOT EXISTS plan_revisions (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  version integer NOT NULL CHECK (version >= 2),
  metric_id bigint REFERENCES goal_metrics (id) ON DELETE CASCADE,
  level smallint CHECK (level BETWEEN 0 AND 11),
  field text NOT NULL CHECK (length(field) BETWEEN 1 AND 40),
  old_value text NOT NULL,
  new_value text NOT NULL,
  reason text NOT NULL CHECK (length(reason) BETWEEN 1 AND 500),
  revised_on date NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS sub_goals (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  level smallint NOT NULL CHECK (level BETWEEN 0 AND 11),
  block smallint CHECK (block BETWEEN 1 AND 4),
  title text NOT NULL CHECK (length(title) BETWEEN 1 AND 120),
  start_date date NOT NULL,
  deadline date NOT NULL CHECK (deadline >= start_date),
  metric_id bigint REFERENCES goal_metrics (id) ON DELETE SET NULL,
  target numeric,
  actual numeric,
  done boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS goal_links (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  level smallint NOT NULL CHECK (level BETWEEN 0 AND 11),
  target_project text NOT NULL CHECK (target_project ~ '^[a-z][a-z0-9-]{0,39}$'),
  target_level smallint NOT NULL CHECK (target_level BETWEEN 0 AND 11),
  kind text NOT NULL CHECK (kind IN ('prerequisite', 'related')),
  label text NOT NULL CHECK (length(label) BETWEEN 1 AND 80),
  UNIQUE (level, target_project, target_level)
);
