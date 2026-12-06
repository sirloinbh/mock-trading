// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/chart/
// Shared numbers for the charts (#1176, #155).

/** How a point is marked besides its colour: the note is shown in the tooltip and in the table, so colour is never the only signal. */
export type ChartStatus = 'normal' | 'warning' | 'destructive';

/** One value on one label. `null` is a gap: the line breaks and no bar is drawn. */
export type ChartPoint = {
  label: string;
  value: number | null;
  status?: ChartStatus;
  note?: string;
};

export type ChartSeries = { name: string; data: ChartPoint[] };

/** The top of the value axis: the largest value rounded up to 1, 2, 2.5, 5 or 10 times a power of ten. Never 0. */
export function niceMax(values: number[]) {
  const max = Math.max(0, ...values.filter(Number.isFinite));
  if (max === 0) return 1;
  const power = 10 ** Math.floor(Math.log10(max));
  const step = [1, 2, 2.5, 5, 10].find((s) => s * power >= max) ?? 10;
  return step * power;
}

/** Share of the axis (0 to 1) that `value` fills, kept inside the axis. */
export function share(value: number, axisMax: number) {
  if (!Number.isFinite(value) || axisMax <= 0) return 0;
  return Math.min(1, Math.max(0, value / axisMax));
}

/** "1,200" or "12.5"; plain English number formatting regardless of the browser language. */
export const formatValue = (value: number) =>
  new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(value);

/** The labels (taken from the first series that has each position) and the series a chart draws. */
export function resolveSeries({
  data,
  series,
  valueLabel,
}: {
  data?: ChartPoint[];
  series?: ChartSeries[];
  valueLabel?: string;
}) {
  const list = series ?? (data ? [{ name: valueLabel ?? 'Value', data }] : []);
  const count = Math.max(0, ...list.map((s) => s.data.length));
  const categories = Array.from(
    { length: count },
    (_, i) => list.find((s) => s.data[i])?.data[i]?.label ?? '',
  );
  return { categories, series: list };
}

export type Axis = { lo: number; hi: number };

/**
 * The value axis. By default it runs from 0 (or the lowest value, when negative) to a round top. `min` and `max` fix an end,
 * for example 0 to 100 for a percentage or 60 to 100 for a heart rate; a fixed end is used exactly as given.
 */
export function axisOf(values: number[], { min, max }: { min?: number; max?: number } = {}): Axis {
  const finite = values.filter(Number.isFinite);
  const lo = min ?? Math.min(0, ...finite);
  let hi = max ?? niceMax(finite);
  if (hi <= lo) hi = lo + 1;
  return { lo, hi };
}

/** Where `value` sits on the axis, 0 (bottom) to 1 (top), kept inside the axis. */
export function position(value: number, { lo, hi }: Axis) {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, (value - lo) / (hi - lo)));
}

/** Runs of consecutive indexes that have a value, so a line can break at a gap instead of drawing a false zero. */
export function runs(values: (number | null)[]) {
  const out: number[][] = [];
  let current: number[] = [];
  values.forEach((value, i) => {
    if (value === null || !Number.isFinite(value)) {
      if (current.length > 0) out.push(current);
      current = [];
    } else current.push(i);
  });
  if (current.length > 0) out.push(current);
  return out;
}

/** The value of each category summed over the series, for the top of a stacked bar axis. Gaps count as 0. */
export function totals(series: ChartSeries[], count: number) {
  return Array.from({ length: count }, (_, i) =>
    series.reduce((sum, s) => sum + (s.data[i]?.value ?? 0), 0),
  );
}
