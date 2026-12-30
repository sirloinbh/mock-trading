// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/chart/
// Shared numbers for the charts (#1176, #155).

/** How a point is marked besides its colour: the note is shown in the tooltip and in the table, so colour is never the only signal. */
export type ChartStatus = 'normal' | 'warning' | 'destructive';

/** One value on one label. `null` is a gap: the line breaks and no bar is drawn. */
export type ChartPoint = {
  label: string;
  value: number | null;
  status?: ChartStatus | undefined;
  note?: string | undefined;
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

const valueFormat = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });

/** "1,200" or "12.5"; plain English number formatting regardless of the browser language. */
export const formatValue = (value: number) => valueFormat.format(value);

/** The labels (taken from the first series that has each position) and the series a chart draws. */
export function resolveSeries({
  data,
  series,
  valueLabel,
}: {
  data?: ChartPoint[] | undefined;
  series?: ChartSeries[] | undefined;
  valueLabel?: string | undefined;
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
export function axisOf(
  values: number[],
  { min, max }: { min?: number | undefined; max?: number | undefined } = {},
): Axis {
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

export type Slice = { label: string; value: number; percent: number; note?: string | undefined };

/**
 * The slices of a whole (#158): negative, missing and zero values are left out, the rest are sorted largest first.
 * More than `limit` slices keep the largest `limit - 1` and add the rest as one "Other" slice, so a chart never needs more
 * colours than the theme has. `percent` is rounded so the slices add up to exactly 100.
 */
export function sliceShares(points: ChartPoint[], limit = 5): Slice[] {
  const kept = points
    .filter(
      (p): p is ChartPoint & { value: number } => Number.isFinite(p.value) && (p.value ?? 0) > 0,
    )
    .sort((a, b) => b.value - a.value);
  const merged =
    kept.length > limit
      ? [
          ...kept.slice(0, limit - 1),
          {
            label: 'Other',
            value: kept.slice(limit - 1).reduce((sum, p) => sum + p.value, 0),
            note: undefined,
          },
        ]
      : kept;
  const total = merged.reduce((sum, p) => sum + p.value, 0);
  const percents = largestRemainder(
    merged.map((p) => p.value),
    total,
    100,
  );
  return merged.map((p, i) => ({
    label: p.label,
    value: p.value,
    percent: percents[i] ?? 0,
    note: p.note,
  }));
}

/** Splits `parts` whole units over the values in proportion, so the counts always add up to `parts` (largest remainder). */
export function largestRemainder(values: number[], total: number, parts: number) {
  if (total <= 0) return values.map(() => 0);
  const exact = values.map((v) => (v / total) * parts);
  const counts = exact.map(Math.floor);
  let left = parts - counts.reduce((a, b) => a + b, 0);
  exact
    .map((x, i) => ({ i, rest: x - Math.floor(x) }))
    .sort((a, b) => b.rest - a.rest)
    .forEach(({ i }) => {
      if (left > 0) {
        counts[i] = (counts[i] ?? 0) + 1;
        left -= 1;
      }
    });
  return counts;
}

export type WaterfallStep = {
  label: string;
  /** The change (negative for a loss), or for a `total` step the value the running sum is set to. */
  value: number;
  /** A subtotal or the end: drawn from zero, in the primary colour. */
  total?: boolean | undefined;
};

export type WaterfallBar = {
  label: string;
  from: number;
  to: number;
  change: number;
  total: boolean;
};

/** The running sum of the steps: each bar runs from where the sum was to where it is. A total step stands on zero. */
export function waterfallBars(steps: WaterfallStep[]): WaterfallBar[] {
  let sum = 0;
  return steps.map((step) => {
    if (step.total) {
      sum = step.value;
      return { label: step.label, from: 0, to: sum, change: sum, total: true };
    }
    const from = sum;
    sum += step.value;
    return { label: step.label, from, to: sum, change: step.value, total: false };
  });
}

export type BrushRange = { start: number; end: number };

/** The count and the sum of the points inside the range (the whole set when there is no range). Gaps count as 0. */
export function brushTotals(data: ChartPoint[], range: BrushRange | null) {
  const picked = range ? data.slice(range.start, range.end + 1) : data;
  return { count: picked.length, sum: picked.reduce((n, p) => n + (p.value ?? 0), 0) };
}
