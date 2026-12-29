// Managed file. Edit it in sirloinbh/project-standards templates/query/frontend/src/level/
// The Level menu's data as GET /api/level returns it (backend/src/standard/level.ts, project-standards #1268), and the
// display helpers the page uses. Rates and status come from the server; the preview before saving uses the same
// @sirloinbh/goal-levels functions, so the two never disagree.
import { type CurveMetric, curveRate, holdRate, LAST_LEVEL, levelTargets, statusOf } from '@sirloinbh/goal-levels';

import type { LevelStatus } from '../components/goal-level/level-format';
import type { LevelRow } from '../components/goal-level/level-ladder';
import { APPS } from '../lib/apps';
import { formatNumber } from '../lib/format';

export type MetricKind = 'curve' | 'hold' | 'milestone';
export type CurveName = 'log' | 'linear' | 'exponential' | 'geometric' | 'table';
export type MilestoneItem = { key: string; title: string; level: number };

export type LevelMetric = {
  id: number;
  key: string;
  label: string;
  kind: MetricKind;
  direction: 'up' | 'down';
  unit: string;
  roundingUnit: number | null;
  curve: CurveName | null;
  baseline: number | null;
  final: number | null;
  table: number[] | null;
  bandMin: number | null;
  bandMax: number | null;
  items: MilestoneItem[];
};
export type PlanRow = { metricId: number; level: number; start: string; end: string; target: number | null; items: MilestoneItem[] };
export type LevelResult = { id: number; metricId: number; level: number; value: number; itemKey: string | null; measuredOn: string };
export type MetricAtLevel = { metricId: number; target: number | null; actual: number | null; rate: number | null; status: LevelStatus | null; measuredOn: string | null };
export type LadderRow = { level: number; start: string; end: string; rate: number | null; status: LevelStatus | null; late: boolean; metrics: MetricAtLevel[] };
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
  status: LevelStatus | null;
};
export type LevelLink = { id: number; level: number; targetProject: string; targetLevel: number; kind: 'prerequisite' | 'related'; label: string };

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

export const LEVEL_PATH = '/api/level';
export const LEVELS = Array.from({ length: LAST_LEVEL + 1 }, (_, n) => n);

/** The level a day belongs to, from Lv0 to the current level: a day before Lv0 counts as Lv0. */
export function levelOn(view: LevelView, date: string) {
  return view.ladder.find((row) => row.level <= view.currentLevel && row.start <= date && date < row.end)?.level ?? (date < (view.ladder[0]?.start ?? '') ? 0 : view.currentLevel);
}

/** "145 kg", "4.5 km", "12"; a missing value is null. */
export function formatValue(value: number | null | undefined, unit: string) {
  if (value === null || value === undefined || Number.isNaN(value)) return null;
  return unit ? `${formatNumber(value)} ${unit}` : formatNumber(value);
}

/** The target text of a metric at a level: a value, a band, or a count of items. */
export function targetText(metric: LevelMetric, row: MetricAtLevel | undefined) {
  if (metric.kind === 'hold') return `${formatValue(metric.bandMin, '')} to ${formatValue(metric.bandMax, metric.unit)}`;
  if (metric.kind === 'milestone') return row?.target ? `${row.target} ${row.target === 1 ? 'item' : 'items'}` : 'No items';
  return formatValue(row?.target, metric.unit) ?? '-';
}

/** The actual text of a metric at a level, or null when nothing is recorded. */
export function actualText(metric: LevelMetric, row: MetricAtLevel | undefined) {
  if (!row || row.actual === null) return null;
  if (metric.kind === 'milestone') return `${row.actual} done`;
  return formatValue(row.actual, metric.unit);
}

/** The ladder of one metric for LevelLadder: its target and actual per level, with the metric's own status. */
export function ladderRows(view: LevelView, metric: LevelMetric): LevelRow[] {
  return view.ladder.map((level) => {
    const row = level.metrics.find((m) => m.metricId === metric.id);
    return { level: level.level, start: level.start, end: level.end, target: targetText(metric, row), actual: actualText(metric, row), status: row?.status ?? null, late: level.late };
  });
}

/** The targets of a metric in the current plan, Lv0 to Lv11. */
export function planTargets(view: LevelView, metricId: number) {
  return LEVELS.map((n) => view.plan.find((p) => p.metricId === metricId && p.level === n)?.target ?? Number.NaN);
}

function curveOf(metric: LevelMetric, targets: number[]): CurveMetric {
  if (metric.curve === 'table' || metric.curve === null) return { curve: 'table', direction: metric.direction, table: targets };
  return { curve: metric.curve, direction: metric.direction, baseline: targets[0] ?? Number.NaN, final: targets[LAST_LEVEL] ?? Number.NaN, ...(metric.roundingUnit === null ? {} : { unit: metric.roundingUnit }) };
}

/** The status a value would get at a level, for LevelResultEntry's preview; null when it cannot be rated. */
export function previewStatus(view: LevelView, metric: LevelMetric, level: number, value: number): LevelStatus | null {
  if (metric.kind === 'hold') return metric.bandMin === null || metric.bandMax === null ? null : statusOf(holdRate({ min: metric.bandMin, max: metric.bandMax }, value));
  if (metric.kind !== 'curve') return null;
  const targets = planTargets(view, metric.id);
  if (targets.some(Number.isNaN)) return null;
  return statusOf(curveRate(curveOf(metric, targets), targets, level, value));
}

/** The Lv0 to Lv11 targets a setup draft would get, or null while the draft is incomplete or invalid. */
export function draftTargets(metric: Pick<LevelMetric, 'kind' | 'curve' | 'direction' | 'baseline' | 'final' | 'roundingUnit' | 'table'>): number[] | null {
  if (metric.kind !== 'curve' || !metric.curve) return null;
  try {
    if (metric.curve === 'table') return metric.table ? levelTargets({ curve: 'table', direction: metric.direction, table: metric.table }) : null;
    if (metric.baseline === null || metric.final === null) return null;
    return levelTargets({ curve: metric.curve, direction: metric.direction, baseline: metric.baseline, final: metric.final, ...(metric.roundingUnit === null ? {} : { unit: metric.roundingUnit }) });
  } catch {
    return null;
  }
}

/** A metric as fixing the plan would use it: a curve without a baseline starts from its latest Lv0 result. */
export function plannedMetric(view: LevelView, metric: LevelMetric): LevelMetric {
  if (metric.kind !== 'curve' || metric.curve === 'table' || metric.baseline !== null) return metric;
  return { ...metric, baseline: latestResult(view, metric.id, 0)?.value ?? null };
}

/** The address of a linked level: the other app's Level menu, at the level's anchor. */
export function linkHref(link: Pick<LevelLink, 'targetProject' | 'targetLevel'>) {
  const app = APPS.find((a) => a.name === link.targetProject);
  return app ? `${app.href}level#lv${link.targetLevel}` : `/level#lv${link.targetLevel}`;
}

/** The latest result of a metric at a level that is not a milestone item, or undefined. */
export function latestResult(view: LevelView, metricId: number, level: number) {
  return view.results.filter((r) => r.metricId === metricId && r.level === level && r.itemKey === null).at(-1);
}
