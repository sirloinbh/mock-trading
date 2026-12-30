// Managed file. Edit it in sirloinbh/project-standards templates/app/backend/src/standard/
// The Level menu API (project-standards ADR-0032, #1268): one goal per app, its metrics, the Lv0 to Lv11 plan, recorded
// results, plan changes, sub-goals, and links to other apps' levels. Every computed value (targets, rates, status,
// dates, re-plan) comes from @sirloinbh/goal-levels; status is computed on each read and never stored. The tables are
// in level-tables.sql, which the app copies into its own migration. Docs: docs/level-menu.md in project-standards.
//
//   registerLevelRoutes(app, pool);                       // in createApp, after express.json and the sign-in
//   export const operations = { ...levelOperations, ... }; // in backend/src/openapi.ts
import {
  type CurveMetric,
  curveRate,
  DEFAULT_SCHEDULE,
  holdRate,
  isLate,
  LAST_LEVEL,
  levelDates,
  levelRate,
  levelTargets,
  milestoneRate,
  replan,
  type Status,
  statusOf,
} from '@sirloinbh/goal-levels';
import type { Express } from 'express';
import type { Pool, PoolClient } from 'pg';
import { z } from 'zod/v4';

import { withTransaction } from './db.js';
import { HttpError, parseId, serviceDate } from './http.js';
import type { Operation } from './openapi.js';

// ---- Input ----------------------------------------------------------------------------------------------------------

const isoDate = z.iso.date({ error: 'Enter a date as YYYY-MM-DD.' });
const level = z.int({ error: 'Enter a level from 0 to 11.' }).min(0, 'Enter a level from 0 to 11.').max(LAST_LEVEL, 'Enter a level from 0 to 11.');
const amount = z.number({ error: 'Enter a number.' }).finite('Enter a number.');
const reason = z.string().trim().min(1, 'Enter a reason.').max(500, 'Keep the reason under 500 characters.');

const item = z.object({
  key: z.string().regex(/^[a-z0-9][a-z0-9_-]{0,39}$/, 'An item key uses lowercase letters, digits, - and _.'),
  title: z.string().trim().min(1, 'Enter an item title.').max(120, 'Keep the item title under 120 characters.'),
  level: z.int().min(1, 'An item belongs to Lv1 to Lv11.').max(LAST_LEVEL, 'An item belongs to Lv1 to Lv11.'),
});

export const levelMetricInput = z
  .object({
    // The saved metric this one replaces, so a changed key keeps its results (#1786); null or absent for a new metric.
    id: z.int().positive().nullable().default(null),
    key: z.string().regex(/^[a-z][a-z0-9_]{0,39}$/, 'A metric key starts with a letter and uses lowercase letters, digits and _.'),
    label: z.string().trim().min(1, 'Enter a metric name.').max(80, 'Keep the metric name under 80 characters.'),
    kind: z.enum(['curve', 'hold', 'milestone'], 'Choose curve, hold or milestone.'),
    direction: z.enum(['up', 'down'], 'Choose up or down.').default('up'),
    unit: z.string().trim().max(20, 'Keep the unit under 20 characters.').default(''),
    roundingUnit: z.number().positive('The rounding unit must be above 0.').nullable().default(null),
    curve: z.enum(['log', 'linear', 'exponential', 'geometric', 'table'], 'Choose a curve.').nullable().default(null),
    baseline: amount.nullable().default(null),
    final: amount.nullable().default(null),
    table: z.array(amount).length(LAST_LEVEL + 1, 'A table lists 12 values, Lv0 to Lv11.').nullable().default(null),
    bandMin: amount.nullable().default(null),
    bandMax: amount.nullable().default(null),
    items: z.array(item).max(200, 'Keep a metric under 200 items.').default([]),
  })
  .superRefine((m, ctx) => {
    if (m.kind === 'curve') {
      if (!m.curve) ctx.addIssue({ code: 'custom', path: ['curve'], message: 'Choose a curve.' });
      if (m.curve === 'table' && !m.table) ctx.addIssue({ code: 'custom', path: ['table'], message: 'Enter the 12 table values.' });
      if (m.curve && m.curve !== 'table' && m.final === null) ctx.addIssue({ code: 'custom', path: ['final'], message: 'Enter the final value.' });
      if (m.curve === 'geometric' && ((m.baseline !== null && m.baseline <= 0) || (m.final !== null && m.final <= 0))) {
        ctx.addIssue({ code: 'custom', path: ['baseline'], message: 'A geometric curve needs a baseline and a final value above 0.' });
      }
    }
    if (m.kind === 'hold' && (m.bandMin === null || m.bandMax === null || m.bandMin > m.bandMax)) {
      ctx.addIssue({ code: 'custom', path: ['bandMin'], message: 'Enter a band whose lowest value is not above its highest.' });
    }
    if (m.kind === 'milestone' && !m.items.length) ctx.addIssue({ code: 'custom', path: ['items'], message: 'Add at least one item.' });
    const keys = new Set<string>();
    for (const [i, it] of m.items.entries()) {
      if (keys.has(it.key)) ctx.addIssue({ code: 'custom', path: ['items', i, 'key'], message: 'Item keys must be different.' });
      keys.add(it.key);
    }
  });

export const levelSetupInput = z
  .object({
    lv0Start: isoDate.default(DEFAULT_SCHEDULE.lv0Start),
    lv1Start: isoDate.default(DEFAULT_SCHEDULE.lv1Start),
    metrics: z.array(levelMetricInput).min(1, 'Add at least one metric.').max(20, 'Keep the goal under 20 metrics.'),
    // Ids of the metrics whose recorded results may be deleted with them, after the person confirmed it (#1786).
    confirmRemoved: z.array(z.int().positive()).max(100).default([]),
  })
  .superRefine((s, ctx) => {
    if (s.lv1Start <= s.lv0Start) ctx.addIssue({ code: 'custom', path: ['lv1Start'], message: 'Lv1 must start after Lv0.' });
    // Lv1 to Lv11 are calendar years; levelDates throws on any other day (#1788).
    if (!s.lv1Start.endsWith('-01-01')) ctx.addIssue({ code: 'custom', path: ['lv1Start'], message: 'Lv1 must start on January 1.' });
    const keys = new Set<string>();
    const ids = new Set<number>();
    for (const [i, m] of s.metrics.entries()) {
      if (m.id !== null && ids.has(m.id)) ctx.addIssue({ code: 'custom', path: ['metrics', i, 'id'], message: 'A metric can be listed once.' });
      if (m.id !== null) ids.add(m.id);
      if (keys.has(m.key)) ctx.addIssue({ code: 'custom', path: ['metrics', i, 'key'], message: 'Metric keys must be different.' });
      keys.add(m.key);
    }
  });

export const levelResultInput = z.object({
  metricId: z.int().positive(),
  level,
  value: amount,
  measuredOn: isoDate,
  itemKey: z.string().max(40).nullable().default(null),
});

export const levelTargetInput = z.object({ metricId: z.int().positive(), level, target: amount, reason });
export const levelReplanInput = z.object({ metricId: z.int().positive(), reason });

export const levelSubGoalInput = z
  .object({
    level,
    block: z.int().min(1).max(4).nullable().default(null),
    title: z.string().trim().min(1, 'Enter a title.').max(120, 'Keep the title under 120 characters.'),
    startDate: isoDate,
    deadline: isoDate,
    metricId: z.int().positive().nullable().default(null),
    target: amount.nullable().default(null),
    actual: amount.nullable().default(null),
    done: z.boolean().default(false),
  })
  .refine((g) => g.deadline >= g.startDate, { path: ['deadline'], message: 'The deadline must not be before the start date.' });

export const levelLinkInput = z.object({
  level,
  targetProject: z.string().regex(/^[a-z][a-z0-9-]{0,39}$/, 'Choose an app.'),
  targetLevel: level,
  kind: z.enum(['prerequisite', 'related'], 'Choose needed first or related.'),
  label: z.string().trim().min(1, 'Enter a label.').max(80, 'Keep the label under 80 characters.'),
});

export type LevelMetricInput = z.output<typeof levelMetricInput>;

// ---- The view -------------------------------------------------------------------------------------------------------

export type LevelMetric = {
  id: number;
  key: string;
  label: string;
  kind: 'curve' | 'hold' | 'milestone';
  direction: 'up' | 'down';
  unit: string;
  roundingUnit: number | null;
  curve: 'log' | 'linear' | 'exponential' | 'geometric' | 'table' | null;
  baseline: number | null;
  final: number | null;
  table: number[] | null;
  bandMin: number | null;
  bandMax: number | null;
  items: { key: string; title: string; level: number }[];
};
export type PlanRow = { metricId: number; level: number; start: string; end: string; target: number | null; items: { key: string; title: string; level: number }[] };
export type LevelResult = { id: number; metricId: number; level: number; value: number; itemKey: string | null; measuredOn: string };
export type LevelRevision = { id: number; version: number; metricId: number | null; level: number | null; field: string; from: string; to: string; reason: string; date: string };
export type LevelSubGoal = {
  id: number;
  level: number;
  block: number | null;
  title: string;
  startDate: string;
  deadline: string;
  metricId: number | null;
  target: number | null;
  actual: number | null;
  done: boolean;
  status: Status | null;
};
export type LevelLink = { id: number; level: number; targetProject: string; targetLevel: number; kind: 'prerequisite' | 'related'; label: string };

export type MetricAtLevel = { metricId: number; target: number | null; actual: number | null; rate: number | null; status: Status | null; measuredOn: string | null };
export type LadderRow = { level: number; start: string; end: string; rate: number | null; status: Status | null; late: boolean; metrics: MetricAtLevel[] };

export type LevelView = {
  today: string;
  fixed: boolean;
  fixedOn: string | null;
  lv0Start: string;
  lv1Start: string;
  currentLevel: number;
  version: number;
  metrics: LevelMetric[];
  plan: PlanRow[];
  results: LevelResult[];
  ladder: LadderRow[];
  revisions: LevelRevision[];
  subGoals: LevelSubGoal[];
  links: LevelLink[];
};

// What the routes send, for the API document and `expectResponse` (#1926). `satisfies` keeps each schema equal to the type.
// The list limits are those of the input schemas (20 metrics, 200 items) and of a Level table in a backup.
const MAX_ROWS = 100_000;
const status = z.enum(['over', 'met', 'partial', 'missed']).nullable();
const planItem = z.object({ key: z.string(), title: z.string(), level: z.int() });
const metricAnswer = z.object({
  id: z.int(),
  key: z.string(),
  label: z.string(),
  kind: z.enum(['curve', 'hold', 'milestone']),
  direction: z.enum(['up', 'down']),
  unit: z.string(),
  roundingUnit: z.number().nullable(),
  curve: z.enum(['log', 'linear', 'exponential', 'geometric', 'table']).nullable(),
  baseline: z.number().nullable(),
  final: z.number().nullable(),
  table: z.array(z.number()).max(LAST_LEVEL + 1).nullable(),
  bandMin: z.number().nullable(),
  bandMax: z.number().nullable(),
  items: z.array(planItem).max(200),
}) satisfies z.ZodType<LevelMetric>;
const metricAtLevel = z.object({ metricId: z.int(), target: z.number().nullable(), actual: z.number().nullable(), rate: z.number().nullable(), status, measuredOn: z.string().nullable() });

export const levelViewAnswer = z.object({
  today: z.string(),
  fixed: z.boolean(),
  fixedOn: z.string().nullable(),
  lv0Start: z.string(),
  lv1Start: z.string(),
  currentLevel: z.int(),
  version: z.int(),
  metrics: z.array(metricAnswer).max(20),
  plan: z.array(z.object({ metricId: z.int(), level: z.int(), start: z.string(), end: z.string(), target: z.number().nullable(), items: z.array(planItem).max(200) })).max(20 * (LAST_LEVEL + 1)),
  results: z.array(z.object({ id: z.int(), metricId: z.int(), level: z.int(), value: z.number(), itemKey: z.string().nullable(), measuredOn: z.string() })).max(MAX_ROWS),
  ladder: z.array(z.object({ level: z.int(), start: z.string(), end: z.string(), rate: z.number().nullable(), status, late: z.boolean(), metrics: z.array(metricAtLevel).max(20) })).max(LAST_LEVEL + 1),
  revisions: z
    .array(
      z.object({ id: z.int(), version: z.int(), metricId: z.int().nullable(), level: z.int().nullable(), field: z.string(), from: z.string(), to: z.string(), reason: z.string(), date: z.string() }),
    )
    .max(MAX_ROWS),
  subGoals: z
    .array(
      z.object({
        id: z.int(),
        level: z.int(),
        block: z.int().nullable(),
        title: z.string(),
        startDate: z.string(),
        deadline: z.string(),
        metricId: z.int().nullable(),
        target: z.number().nullable(),
        actual: z.number().nullable(),
        done: z.boolean(),
        status,
      }),
    )
    .max(MAX_ROWS),
  links: z.array(z.object({ id: z.int(), level: z.int(), targetProject: z.string(), targetLevel: z.int(), kind: z.enum(['prerequisite', 'related']), label: z.string() })).max(MAX_ROWS),
}) satisfies z.ZodType<LevelView>;

/** The level whose dates contain `today`: 0 before Lv1 starts, 11 after the last level ends. */
export function currentLevelOf(dates: { level: number; start: string; end: string }[], today: string) {
  const found = dates.find((d) => d.start <= today && today < d.end);
  if (found) return found.level;
  return today < (dates[0]?.start ?? '') ? 0 : LAST_LEVEL;
}

/** A metric as @sirloinbh/goal-levels sees it, with the plan's current targets as the source of truth. */
export function curveOf(metric: LevelMetric, targets: number[]): CurveMetric {
  if (metric.curve === 'table' || metric.curve === null) return { curve: 'table', direction: metric.direction, table: targets };
  return { curve: metric.curve, direction: metric.direction, baseline: targets[0] ?? Number.NaN, final: targets[LAST_LEVEL] ?? Number.NaN, ...(metric.roundingUnit === null ? {} : { unit: metric.roundingUnit }) };
}

/** The targets of one metric, Lv0 to Lv11, from plan rows; a level without a target is NaN. */
export function targetsOf(plan: PlanRow[], metricId: number) {
  const targets = Array.from({ length: LAST_LEVEL + 1 }, () => Number.NaN);
  for (const row of plan) if (row.metricId === metricId && row.target !== null) targets[row.level] = row.target;
  return targets;
}

/** The latest result of a metric at a level: the latest measured day, then the latest entry. */
function latest(results: LevelResult[], metricId: number, lv: number) {
  return results
    .filter((r) => r.metricId === metricId && r.level === lv && r.itemKey === null)
    .sort((a, b) => (a.measuredOn === b.measuredOn ? a.id - b.id : a.measuredOn < b.measuredOn ? -1 : 1))
    .at(-1);
}

/**
 * The ladder: per level and metric, the target, the latest actual value, the rate and the status; per level, the lowest
 * rate (ADR-0032 section 4). A level is not rated while a curve or hold metric has no result at it. It is late when it
 * was reached on or after its end date. The reached day is the first day each metric met this level, so items of later
 * levels and later measurements do not move it (#1790).
 */
export function buildLadder(metrics: LevelMetric[], plan: PlanRow[], results: LevelResult[], dates: { level: number; start: string; end: string }[]): LadderRow[] {
  return dates.map(({ level: lv, start, end }) => {
    // The first day each metric met this level.
    const met: string[] = [];
    const firstMet = (metricId: number, rateOf: (value: number) => number | null) => {
      const days = results.filter((r) => r.metricId === metricId && r.level === lv && r.itemKey === null && (rateOf(r.value) ?? 0) >= 1).map((r) => r.measuredOn);
      const first = days.sort()[0];
      if (first !== undefined) met.push(first);
    };
    const rows = metrics.map((metric): MetricAtLevel => {
      if (metric.kind === 'milestone') {
        const items = plan
          .filter((p) => p.metricId === metric.id)
          .flatMap((p) => p.items)
          .map((it) => {
            const first = results.filter((r) => r.metricId === metric.id && r.itemKey === it.key).map((r) => r.measuredOn).sort()[0];
            return { level: it.level, done: first !== undefined, first };
          });
        const rate = milestoneRate(items, lv);
        const due = items.filter((it) => it.level <= lv);
        const last = due.flatMap((it) => it.first ?? []).sort().at(-1);
        if (last !== undefined) met.push(last);
        return { metricId: metric.id, target: due.length || null, actual: due.filter((it) => it.done).length, rate, status: rate === null ? null : statusOf(rate), measuredOn: last ?? null };
      }
      const result = latest(results, metric.id, lv);
      if (metric.kind === 'hold') {
        const { bandMin: min, bandMax: max } = metric;
        const rateOf = (value: number) => (min !== null && max !== null ? holdRate({ min, max }, value) : null);
        const rate = result ? rateOf(result.value) : null;
        firstMet(metric.id, rateOf);
        return { metricId: metric.id, target: null, actual: result?.value ?? null, rate, status: rate === null ? null : statusOf(rate), measuredOn: result?.measuredOn ?? null };
      }
      const targets = targetsOf(plan, metric.id);
      const target = targets[lv] === undefined || Number.isNaN(targets[lv]) ? null : targets[lv];
      const rateOf = (value: number) => (target !== null && targets.every((t) => !Number.isNaN(t)) ? curveRate(curveOf(metric, targets), targets, lv, value) : null);
      const rate = result ? rateOf(result.value) : null;
      firstMet(metric.id, rateOf);
      return { metricId: metric.id, target, actual: result?.value ?? null, rate, status: rate === null ? null : statusOf(rate), measuredOn: result?.measuredOn ?? null };
    });
    const missing = metrics.some((m, i) => m.kind !== 'milestone' && rows[i]?.actual === null);
    const rate = !metrics.length || missing ? null : levelRate(rows.map((r) => r.rate));
    const reachedOn = met.sort().at(-1);
    const late = rate !== null && rate >= 1 && reachedOn !== undefined && isLate(reachedOn, end);
    return { level: lv, start, end, rate, status: rate === null ? null : statusOf(rate), late, metrics: rows };
  });
}

/** A sub-goal's status when it has a target and an actual value, measured from the previous level's target. */
export function subGoalStatus(goal: Omit<LevelSubGoal, 'status'>, metrics: LevelMetric[], plan: PlanRow[]): Status | null {
  if (goal.target === null || goal.actual === null) return null;
  const metric = metrics.find((m) => m.id === goal.metricId);
  const targets = metric ? targetsOf(plan, metric.id) : [];
  const from = (metric && goal.level > 0 && !Number.isNaN(targets[goal.level - 1]) ? targets[goal.level - 1] : 0) ?? 0;
  const direction = metric?.direction ?? 'up';
  if (goal.target === from) return statusOf(direction === 'up' ? (goal.actual >= goal.target ? 1 : 0) : goal.actual <= goal.target ? 1 : 0);
  return statusOf((goal.actual - from) / (goal.target - from));
}

/** The plan rows of version 1: dates from the schedule, targets from each metric's curve, milestone items per level. */
export function firstPlan(metrics: LevelMetric[], dates: { level: number; start: string; end: string }[]): PlanRow[] {
  return metrics.flatMap((metric) => {
    let targets: (number | null)[] = Array.from({ length: LAST_LEVEL + 1 }, () => null);
    if (metric.kind === 'curve') {
      if (metric.curve === 'table') targets = levelTargets({ curve: 'table', direction: metric.direction, table: metric.table ?? [] });
      else if (metric.curve && metric.baseline !== null && metric.final !== null) {
        targets = levelTargets({ curve: metric.curve, direction: metric.direction, baseline: metric.baseline, final: metric.final, ...(metric.roundingUnit === null ? {} : { unit: metric.roundingUnit }) });
      } else throw new HttpError(400, `Enter the baseline and final value of ${metric.label}, or record its Lv0 result.`);
    }
    return dates.map((d) => ({ metricId: metric.id, level: d.level, start: d.start, end: d.end, target: targets[d.level] ?? null, items: metric.items.filter((it) => it.level === d.level) }));
  });
}

// ---- Storage --------------------------------------------------------------------------------------------------------

type Db = Pick<PoolClient, 'query'>;
const num = (v: unknown) => (v === null || v === undefined ? null : Number(v));
// Dates are read as text (`::text`), so the pg date parser and the server time zone never shift a day.
const day = (v: unknown) => String(v);

const metricSql = `SELECT id, key, label, kind, direction, unit, rounding_unit, curve, baseline, final_value, table_values,
  band_min, band_max, items FROM goal_metrics ORDER BY position, id`;

function metricOf(r: Record<string, unknown>): LevelMetric {
  return {
    id: Number(r['id']),
    key: String(r['key']),
    label: String(r['label']),
    kind: r['kind'] as LevelMetric['kind'],
    direction: r['direction'] as LevelMetric['direction'],
    unit: String(r['unit']),
    roundingUnit: num(r['rounding_unit']),
    curve: (r['curve'] ?? null) as LevelMetric['curve'],
    baseline: num(r['baseline']),
    final: num(r['final_value']),
    table: Array.isArray(r['table_values']) ? r['table_values'].map(Number) : null,
    bandMin: num(r['band_min']),
    bandMax: num(r['band_max']),
    items: (r['items'] ?? []) as LevelMetric['items'],
  };
}

async function settingsOf(db: Db) {
  const row = (await db.query('SELECT lv0_start::text, lv1_start::text, fixed_on::text FROM goal_settings WHERE id = 1')).rows[0];
  return row
    ? { lv0Start: day(row.lv0_start), lv1Start: day(row.lv1_start), fixedOn: row.fixed_on === null ? null : day(row.fixed_on) }
    : { lv0Start: DEFAULT_SCHEDULE.lv0Start, lv1Start: DEFAULT_SCHEDULE.lv1Start, fixedOn: null };
}

async function currentVersion(db: Db) {
  return Number((await db.query('SELECT coalesce(max(version), 0) AS v FROM level_plans')).rows[0].v);
}

async function planOf(db: Db, version: number): Promise<PlanRow[]> {
  const { rows } = await db.query('SELECT metric_id, level, start_date::text, end_date::text, target, items FROM level_plans WHERE version = $1 ORDER BY metric_id, level', [version]);
  return rows.map((r) => ({ metricId: Number(r.metric_id), level: Number(r.level), start: day(r.start_date), end: day(r.end_date), target: num(r.target), items: r.items ?? [] }));
}

async function insertPlan(db: Db, version: number, plan: PlanRow[]) {
  for (const p of plan) {
    await db.query('INSERT INTO level_plans (version, metric_id, level, start_date, end_date, target, items) VALUES ($1, $2, $3, $4, $5, $6, $7)', [
      version,
      p.metricId,
      p.level,
      p.start,
      p.end,
      p.target,
      JSON.stringify(p.items),
    ]);
  }
}

export async function readLevelView(db: Db, today = serviceDate()): Promise<LevelView> {
  const settings = await settingsOf(db);
  const dates = levelDates({ lv0Start: settings.lv0Start, lv1Start: settings.lv1Start });
  const metrics = (await db.query(metricSql)).rows.map(metricOf);
  const version = await currentVersion(db);
  const plan = version ? await planOf(db, version) : [];
  const results = (await db.query('SELECT id, metric_id, level, value, item_key, measured_on::text FROM level_results ORDER BY measured_on, id')).rows.map((r) => ({
    id: Number(r.id),
    metricId: Number(r.metric_id),
    level: Number(r.level),
    value: Number(r.value),
    itemKey: r.item_key ?? null,
    measuredOn: day(r.measured_on),
  }));
  const revisions = (await db.query('SELECT id, version, metric_id, level, field, old_value, new_value, reason, revised_on::text FROM plan_revisions ORDER BY version DESC, id DESC')).rows.map((r) => ({
    id: Number(r.id),
    version: Number(r.version),
    metricId: num(r.metric_id),
    level: num(r.level),
    field: String(r.field),
    from: String(r.old_value),
    to: String(r.new_value),
    reason: String(r.reason),
    date: day(r.revised_on),
  }));
  const goals = (await db.query('SELECT id, level, block, title, start_date::text, deadline::text, metric_id, target, actual, done FROM sub_goals ORDER BY level, block NULLS FIRST, start_date, id')).rows.map((r) => ({
    id: Number(r.id),
    level: Number(r.level),
    block: num(r.block),
    title: String(r.title),
    startDate: day(r.start_date),
    deadline: day(r.deadline),
    metricId: num(r.metric_id),
    target: num(r.target),
    actual: num(r.actual),
    done: Boolean(r.done),
  }));
  const links = (await db.query('SELECT id, level, target_project, target_level, kind, label FROM goal_links ORDER BY level, id')).rows.map((r) => ({
    id: Number(r.id),
    level: Number(r.level),
    targetProject: String(r.target_project),
    targetLevel: Number(r.target_level),
    kind: r.kind as LevelLink['kind'],
    label: String(r.label),
  }));
  return {
    today,
    fixed: version > 0,
    fixedOn: settings.fixedOn,
    lv0Start: settings.lv0Start,
    lv1Start: settings.lv1Start,
    currentLevel: currentLevelOf(dates, today),
    version,
    metrics,
    plan,
    results,
    ladder: version ? buildLadder(metrics, plan, results, dates) : [],
    revisions,
    subGoals: goals.map((g) => ({ ...g, status: subGoalStatus(g, metrics, plan) })),
    links,
  };
}

const formatValue = (v: number | null) => (v === null || Number.isNaN(v) ? '-' : String(v));

/** Saves a new plan version that differs from the current one in `change`, with one revision row (ADR-0032 section 5). */
async function revise(db: Db, change: (plan: PlanRow[]) => PlanRow[], revision: { metricId: number | null; level: number | null; field: string; from: string; to: string; reason: string }) {
  // Two changes at once would both write version + 1; the lock makes the second wait and read the new version.
  await db.query('LOCK TABLE level_plans IN EXCLUSIVE MODE');
  const version = await currentVersion(db);
  if (!version) throw new HttpError(409, 'Fix the plan first.');
  const next = change(await planOf(db, version));
  await insertPlan(db, version + 1, next);
  await db.query('INSERT INTO plan_revisions (version, metric_id, level, field, old_value, new_value, reason, revised_on) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)', [
    version + 1,
    revision.metricId,
    revision.level,
    revision.field,
    revision.from,
    revision.to,
    revision.reason,
    serviceDate(),
  ]);
}

async function metricById(db: Db, id: number) {
  const metric = (await db.query(metricSql)).rows.map(metricOf).find((m) => m.id === id);
  if (!metric) throw new HttpError(404, 'Metric not found');
  return metric;
}

// ---- Backup (#1283) -------------------------------------------------------------------------------------------------
// The app's own JSON backup carries the Level data as an optional `level` section:
//
//   data.level = await exportLevel(client);                        // in the backup snapshot
//   level: levelBackup.optional(),                                 // in the app's backup schema
//   if (backup.level) summary.level = await restoreLevel(client, backup.level, mode); // in the restore transaction
//
// Rows are stored as the tables hold them (to_jsonb), ids included, so plans, results, revisions and sub-goals keep
// pointing at their metric. A file without the section leaves the Level tables unchanged.

/** The Level tables in foreign-key order: a table only points at tables before it. */
export const LEVEL_TABLES = ['goal_settings', 'goal_metrics', 'level_plans', 'level_results', 'plan_revisions', 'sub_goals', 'goal_links'] as const;
export type LevelTable = (typeof LEVEL_TABLES)[number];

const backupRows = z.array(z.record(z.string(), z.unknown()), { error: 'Each Level table in the backup is a list of rows.' }).max(MAX_ROWS, 'A Level table in the backup has too many rows.');

/** The `level` section of an app backup. Postgres checks every value again on restore. */
export const levelBackup = z.object(
  {
    version: z.literal(1, { error: 'This Level backup version is not supported.' }),
    tables: z.object(Object.fromEntries(LEVEL_TABLES.map((t) => [t, t === 'goal_settings' ? backupRows.max(1, 'The Level settings hold one row.') : backupRows])) as Record<LevelTable, typeof backupRows>),
  },
  { error: 'The Level section of the backup is not valid.' },
);
export type LevelBackup = z.output<typeof levelBackup>;
export type LevelRestoreSummary = { restored: boolean; deleted: number; added: Record<LevelTable, number> };

/** Every Level row, ids included. Call it inside the backup's snapshot transaction. */
export async function exportLevel(db: Db): Promise<LevelBackup> {
  const tables = {} as LevelBackup['tables'];
  for (const t of LEVEL_TABLES) tables[t] = (await db.query(`SELECT to_jsonb(t) AS row FROM ${t} t ORDER BY id`)).rows.map((r) => r.row);
  return { version: 1, tables };
}

const countAll = async (db: Db) => {
  let n = 0;
  for (const t of LEVEL_TABLES) n += Number((await db.query(`SELECT count(*) AS n FROM ${t}`)).rows[0].n);
  return n;
};

/**
 * Restores a `level` section inside the caller's transaction. `replace` deletes the Level rows first; `merge` restores
 * only while the Level tables are empty (one goal per app, so two plans are never mixed) and otherwise skips the
 * section with restored: false. Ids are kept and the id counters move past them.
 */
export async function restoreLevel(db: Db, backup: LevelBackup, mode: 'replace' | 'merge' = 'replace'): Promise<LevelRestoreSummary> {
  const added = Object.fromEntries(LEVEL_TABLES.map((t) => [t, 0])) as Record<LevelTable, number>;
  await db.query(`LOCK TABLE ${LEVEL_TABLES.join(', ')} IN EXCLUSIVE MODE`);
  const existing = await countAll(db);
  if (mode === 'merge' && existing > 0) return { restored: false, deleted: 0, added };
  for (const t of [...LEVEL_TABLES].reverse()) await db.query(`DELETE FROM ${t}`);
  for (const t of LEVEL_TABLES) {
    const rows = backup.tables[t];
    if (rows.length) {
      // Only the columns the file has, so a column added later takes its default for an older file.
      const keys = new Set(rows.flatMap((r) => Object.keys(r)));
      const columns = (await db.query('SELECT column_name FROM information_schema.columns WHERE table_schema = current_schema() AND table_name = $1 ORDER BY ordinal_position', [t])).rows
        .map((r) => String(r.column_name))
        .filter((c) => keys.has(c))
        .map((c) => `"${c}"`)
        .join(', ');
      if (!columns) throw new HttpError(400, `The Level backup rows of ${t} have no known column.`);
      await db.query(`INSERT INTO ${t} (${columns}) OVERRIDING SYSTEM VALUE SELECT ${columns} FROM jsonb_populate_recordset(NULL::${t}, $1::jsonb)`, [JSON.stringify(rows)]);
      added[t] = rows.length;
    }
    if (t !== 'goal_settings') await db.query(`SELECT setval(pg_get_serial_sequence('${t}', 'id'), coalesce(max(id), 1), max(id) IS NOT NULL) FROM ${t}`);
  }
  return { restored: true, deleted: existing, added };
}

/**
 * Matches the metrics of a setup to the saved ones, by id or, without one, by key, and deletes the saved ones that are
 * left over. A metric with recorded results is deleted only when `confirmRemoved` names it (#1786). Returns the id each
 * metric keeps, null for a new one.
 */
async function matchMetrics(db: Db, input: z.output<typeof levelSetupInput>): Promise<(number | null)[]> {
  // The row locks make a result that is being recorded wait, so none is deleted uncounted.
  const saved = (await db.query('SELECT id, key, label FROM goal_metrics ORDER BY position, id FOR UPDATE')).rows.map((r) => ({ id: Number(r.id), key: String(r.key), label: String(r.label) }));
  const named = new Set(input.metrics.map((m) => m.id));
  const ids = input.metrics.map((m) => {
    if (m.id === null) return saved.find((s) => s.key === m.key && !named.has(s.id))?.id ?? null;
    if (!saved.some((s) => s.id === m.id)) throw new HttpError(409, `${m.label} was removed on another device. Reload the page.`);
    return m.id;
  });
  const removed = saved.filter((s) => !ids.includes(s.id));
  for (const metric of removed) {
    if (input.confirmRemoved.includes(metric.id)) continue;
    const count = Number((await db.query('SELECT count(*) AS n FROM level_results WHERE metric_id = $1', [metric.id])).rows[0].n);
    if (count) throw new HttpError(409, `Saving would remove ${metric.label} and its ${count} recorded ${count === 1 ? 'result' : 'results'}. Confirm the removal first.`);
  }
  await db.query('DELETE FROM goal_metrics WHERE id = ANY($1::bigint[])', [removed.map((m) => m.id)]);
  // Keys are unique row by row, so two metrics that swap keys need a free name in between.
  await db.query("UPDATE goal_metrics SET key = 'renaming_' || id");
  return ids;
}

// ---- Routes ---------------------------------------------------------------------------------------------------------

const view: Operation['response'] = ['LevelView', levelViewAnswer];
const created: Operation['response'] = ['LevelCreated', z.object({ id: z.int() })];
const done: Operation['response'] = ['LevelDone', z.object({ ok: z.literal(true) })];

export const levelOperations: Record<string, Operation> = {
  'GET /api/level': { summary: 'The goal, its metrics, the current plan, results, ladder with computed status, plan changes, sub-goals and links', response: view, status: [200] },
  'PUT /api/level/setup': { summary: 'Save the Lv0 setup (dates and metrics) while the plan is not fixed', body: ['LevelSetup', levelSetupInput], response: view, status: [200, 400, 409] },
  'POST /api/level/plan': { summary: 'Fix the plan: version 1 from the Lv0 setup', response: view, status: [200, 400, 409] },
  'POST /api/level/results': { summary: 'Record an actual value of a metric at a level → 201', body: ['LevelResult', levelResultInput], response: created, status: [201, 400, 404] },
  'DELETE /api/level/results/:id': { summary: 'Delete a recorded result', response: done, status: [200, 404] },
  'POST /api/level/targets': { summary: 'Change one target with a reason: a new plan version', body: ['LevelTarget', levelTargetInput], response: view, status: [200, 400, 404, 409] },
  'POST /api/level/replan': { summary: 'Re-plan a metric from its latest result: a new plan version', body: ['LevelReplan', levelReplanInput], response: view, status: [200, 400, 404, 409] },
  'POST /api/level/sub-goals': { summary: 'Add a sub-goal → 201', body: ['LevelSubGoal', levelSubGoalInput], response: created, status: [201, 400] },
  'PUT /api/level/sub-goals/:id': { summary: 'Update a sub-goal', body: ['LevelSubGoal', levelSubGoalInput], response: done, status: [200, 400, 404] },
  'DELETE /api/level/sub-goals/:id': { summary: 'Delete a sub-goal', response: done, status: [200, 404] },
  'POST /api/level/links': { summary: 'Link a level to a level of this or another app → 201', body: ['LevelLink', levelLinkInput], response: created, status: [201, 400, 409] },
  'DELETE /api/level/links/:id': { summary: 'Delete a link', response: done, status: [200, 404] },
};

/** Registers the Level menu routes. Call it in createApp after express.json and the sign-in middleware. */
export function registerLevelRoutes(app: Express, pool: Pool) {
  app.get('/api/level', async (_req, res) => {
    res.json(await readLevelView(pool));
  });

  app.put('/api/level/setup', async (req, res) => {
    const input = levelSetupInput.parse(req.body);
    const view = await withTransaction(pool, async (db) => {
      if (await currentVersion(db)) throw new HttpError(409, 'The plan is fixed. Change it with a target change or a re-plan.');
      await db.query(
        `INSERT INTO goal_settings (id, lv0_start, lv1_start) VALUES (1, $1, $2)
         ON CONFLICT (id) DO UPDATE SET lv0_start = EXCLUDED.lv0_start, lv1_start = EXCLUDED.lv1_start`,
        [input.lv0Start, input.lv1Start],
      );
      const ids = await matchMetrics(db, input);
      for (const [position, m] of input.metrics.entries()) {
        const id = ids[position] ?? null;
        await db.query(
          id === null
            ? `INSERT INTO goal_metrics (key, label, kind, direction, unit, rounding_unit, curve, baseline, final_value, table_values, band_min, band_max, items, position)
               VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)`
            : `UPDATE goal_metrics SET key = $1, label = $2, kind = $3, direction = $4, unit = $5, rounding_unit = $6, curve = $7, baseline = $8,
                 final_value = $9, table_values = $10, band_min = $11, band_max = $12, items = $13, position = $14 WHERE id = $15`,
          [
            m.key,
            m.label,
            m.kind,
            m.direction,
            m.unit,
            m.roundingUnit,
            m.kind === 'curve' ? m.curve : null,
            m.baseline,
            m.final,
            m.table === null ? null : JSON.stringify(m.table),
            m.bandMin,
            m.bandMax,
            JSON.stringify(m.items),
            position,
            ...(id === null ? [] : [id]),
          ],
        );
      }
      // Read inside the transaction: a setup the page cannot show is not stored (#1788).
      return readLevelView(db);
    });
    res.json(view);
  });

  app.post('/api/level/plan', async (_req, res) => {
    await withTransaction(pool, async (db) => {
      await db.query('LOCK TABLE level_plans IN EXCLUSIVE MODE');
      if (await currentVersion(db)) throw new HttpError(409, 'The plan is already fixed.');
      const settings = await settingsOf(db);
      const metrics = (await db.query(metricSql)).rows.map(metricOf);
      if (!metrics.length) throw new HttpError(400, 'Add at least one metric.');
      // A curve metric without a baseline takes its latest Lv0 result, the measured starting point.
      const results = (await db.query('SELECT id, metric_id, level, value, item_key, measured_on::text FROM level_results WHERE level = 0')).rows.map((r) => ({
        id: Number(r.id),
        metricId: Number(r.metric_id),
        level: 0,
        value: Number(r.value),
        itemKey: r.item_key ?? null,
        measuredOn: day(r.measured_on),
      }));
      for (const m of metrics) {
        if (m.kind === 'curve' && m.curve !== 'table' && m.baseline === null) {
          const lv0 = latest(results, m.id, 0);
          if (lv0) {
            m.baseline = lv0.value;
            await db.query('UPDATE goal_metrics SET baseline = $1 WHERE id = $2', [lv0.value, m.id]);
          }
        }
      }
      const dates = levelDates({ lv0Start: settings.lv0Start, lv1Start: settings.lv1Start });
      await insertPlan(db, 1, firstPlan(metrics, dates));
      await db.query('UPDATE goal_settings SET fixed_on = $1 WHERE id = 1', [serviceDate()]);
    });
    res.json(await readLevelView(pool));
  });

  app.post('/api/level/results', async (req, res) => {
    const input = levelResultInput.parse(req.body);
    if (input.measuredOn > serviceDate()) throw new HttpError(400, 'The measured day cannot be in the future.');
    const metric = await metricById(pool, input.metricId);
    if (metric.kind === 'milestone') {
      if (!metric.items.some((it) => it.key === input.itemKey)) throw new HttpError(400, 'Choose an item of this metric.');
    } else if (input.itemKey !== null) throw new HttpError(400, 'Only a milestone result names an item.');
    const row = (
      await pool.query('INSERT INTO level_results (metric_id, level, value, item_key, measured_on) VALUES ($1, $2, $3, $4, $5) RETURNING id', [
        input.metricId,
        input.level,
        metric.kind === 'milestone' ? 1 : input.value,
        input.itemKey,
        input.measuredOn,
      ])
    ).rows[0];
    res.status(201).json({ id: Number(row.id) });
  });

  app.delete('/api/level/results/:id', async (req, res) => {
    const r = await pool.query('DELETE FROM level_results WHERE id = $1', [parseId(req.params.id, 'result')]);
    if (!r.rowCount) throw new HttpError(404, 'Result not found');
    res.json({ ok: true });
  });

  app.post('/api/level/targets', async (req, res) => {
    const input = levelTargetInput.parse(req.body);
    await withTransaction(pool, async (db) => {
      const metric = await metricById(db, input.metricId);
      if (metric.kind !== 'curve') throw new HttpError(400, 'Only a curve metric has targets.');
      if (input.level === 0) throw new HttpError(400, 'Lv0 is the measured baseline; change a later level.');
      const version = await currentVersion(db);
      const row = (version ? await planOf(db, version) : []).find((p) => p.metricId === metric.id && p.level === input.level);
      if (!row) throw new HttpError(409, 'Fix the plan first.');
      if (row.target === input.target) throw new HttpError(409, 'The target is already this value.');
      await revise(db, (plan) => plan.map((p) => (p.metricId === metric.id && p.level === input.level ? { ...p, target: input.target } : p)), {
        metricId: metric.id,
        level: input.level,
        field: 'Target',
        from: `${formatValue(row.target)} ${metric.unit}`.trim(),
        to: `${formatValue(input.target)} ${metric.unit}`.trim(),
        reason: input.reason,
      });
    });
    res.json(await readLevelView(pool));
  });

  app.post('/api/level/replan', async (req, res) => {
    const input = levelReplanInput.parse(req.body);
    await withTransaction(pool, async (db) => {
      const metric = await metricById(db, input.metricId);
      if (metric.kind !== 'curve') throw new HttpError(400, 'Only a curve metric can be re-planned.');
      if (metric.curve === 'table') throw new HttpError(400, 'A table metric is re-planned by changing its remaining targets one by one.');
      const result = (
        await db.query('SELECT level, value FROM level_results WHERE metric_id = $1 AND item_key IS NULL ORDER BY level DESC, measured_on DESC, id DESC LIMIT 1', [
          metric.id,
        ])
      ).rows[0];
      if (!result) throw new HttpError(400, 'Record a result first; a re-plan starts from the latest one.');
      const k = Math.min(Number(result.level), LAST_LEVEL - 1);
      const version = await currentVersion(db);
      if (!version) throw new HttpError(409, 'Fix the plan first.');
      const targets = targetsOf(await planOf(db, version), metric.id);
      if (metric.curve === 'geometric' && Number(result.value) <= 0) throw new HttpError(400, 'A geometric re-plan needs a result above 0.');
      const next = replan(curveOf(metric, targets), targets, k, Number(result.value));
      const changed = next.map((t, n) => (t === targets[n] ? null : n)).filter((n): n is number => n !== null);
      if (!changed.length) throw new HttpError(409, 'The re-plan gives the same targets as the current plan.');
      const list = (values: number[]) => changed.map((n) => `Lv${n} ${formatValue(values[n] ?? null)}`).join(', ');
      await revise(db, (plan) => plan.map((p) => (p.metricId === metric.id ? { ...p, target: next[p.level] ?? null } : p)), {
        metricId: metric.id,
        level: k,
        field: `Re-plan from Lv${k}`,
        from: list(targets),
        to: list(next),
        reason: input.reason,
      });
    });
    res.json(await readLevelView(pool));
  });

  const subGoalValues = (g: z.output<typeof levelSubGoalInput>) => [g.level, g.block, g.title, g.startDate, g.deadline, g.metricId, g.target, g.actual, g.done];
  app.post('/api/level/sub-goals', async (req, res) => {
    const input = levelSubGoalInput.parse(req.body);
    const row = (
      await pool.query(
        'INSERT INTO sub_goals (level, block, title, start_date, deadline, metric_id, target, actual, done) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING id',
        subGoalValues(input),
      )
    ).rows[0];
    res.status(201).json({ id: Number(row.id) });
  });

  app.put('/api/level/sub-goals/:id', async (req, res) => {
    const id = parseId(req.params.id, 'sub-goal');
    const input = levelSubGoalInput.parse(req.body);
    const r = await pool.query(
      'UPDATE sub_goals SET level = $2, block = $3, title = $4, start_date = $5, deadline = $6, metric_id = $7, target = $8, actual = $9, done = $10 WHERE id = $1',
      [id, ...subGoalValues(input)],
    );
    if (!r.rowCount) throw new HttpError(404, 'Sub-goal not found');
    res.json({ ok: true });
  });

  app.delete('/api/level/sub-goals/:id', async (req, res) => {
    const r = await pool.query('DELETE FROM sub_goals WHERE id = $1', [parseId(req.params.id, 'sub-goal')]);
    if (!r.rowCount) throw new HttpError(404, 'Sub-goal not found');
    res.json({ ok: true });
  });

  app.post('/api/level/links', async (req, res) => {
    const input = levelLinkInput.parse(req.body);
    const row = (
      await pool.query(
        `INSERT INTO goal_links (level, target_project, target_level, kind, label) VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (level, target_project, target_level) DO NOTHING RETURNING id`,
        [input.level, input.targetProject, input.targetLevel, input.kind, input.label],
      )
    ).rows[0];
    if (!row) throw new HttpError(409, 'This level already links to that level.');
    res.status(201).json({ id: Number(row.id) });
  });

  app.delete('/api/level/links/:id', async (req, res) => {
    const r = await pool.query('DELETE FROM goal_links WHERE id = $1', [parseId(req.params.id, 'link')]);
    if (!r.rowCount) throw new HttpError(404, 'Link not found');
    res.json({ ok: true });
  });
}
