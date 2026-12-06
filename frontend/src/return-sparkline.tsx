import { signedPercent } from './format';
import type { ReturnPoint } from './mock-return-chart';
import { formatMonthDay } from './quote-format';

// #37 A tiny line of the account's daily return for the Overview. It draws with plain SVG (no chart library, so
// the Overview does not load Recharts) and has a text alternative: the first and last day and the return on each.
// Fewer than two days is not a trend, so nothing is drawn.

const width = 160;
const height = 40;
const pad = 2;

export function ReturnSparkline({ points }: { points: ReturnPoint[] }) {
  if (points.length < 2) return null;
  const values = points.map((point) => Number(point.returnPct));
  const min = Math.min(...values, 0);
  const max = Math.max(...values, 0);
  const span = max - min || 1;
  const x = (index: number) => pad + (index / (points.length - 1)) * (width - 2 * pad);
  const y = (value: number) => pad + (1 - (value - min) / span) * (height - 2 * pad);
  const line = values
    .map((value, index) => `${x(index).toFixed(1)},${y(value).toFixed(1)}`)
    .join(' ');
  const first = points[0];
  const last = points[points.length - 1];
  if (!first || !last) return null;
  return (
    <svg
      role="img"
      aria-label={`Return by day: ${signedPercent(first.returnPct)} on ${formatMonthDay(first.date)}, ${signedPercent(last.returnPct)} on ${formatMonthDay(last.date)}, ${points.length} days`}
      viewBox={`0 0 ${width} ${height}`}
      className="h-10 w-full text-[var(--chart-series-1)]"
      preserveAspectRatio="none"
    >
      <line
        x1={pad}
        x2={width - pad}
        y1={y(0)}
        y2={y(0)}
        stroke="currentColor"
        strokeOpacity="0.25"
        strokeDasharray="2 3"
      />
      <polyline
        points={line}
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}
