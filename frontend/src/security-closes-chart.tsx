import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  type TooltipContentProps,
  XAxis,
  YAxis,
} from 'recharts';

import { EmptyChart } from './chart-boundary';
import { formatMonthDay, formatPrice } from './quote-format';

// #38 The stored daily closes of one security as an area. One series, so no legend: the card title names it.
// Days without a stored close are not in the data, so the line runs straight across them and nothing is
// invented; the table under the chart lists every stored day. Colors as in mock-return-chart (#40).

export type ClosePoint = { date: string; close: string };
type Currency = 'KRW' | 'USD';

function CloseTooltip({ active, payload, currency }: TooltipContentProps & { currency: Currency }) {
  const point = active ? (payload[0]?.payload as ClosePoint | undefined) : undefined;
  if (!point) return null;
  return (
    <div className="rounded-md border bg-popover px-3 py-2 text-body-sm text-popover-foreground shadow-sm">
      <p className="font-medium">{formatMonthDay(point.date)}</p>
      <p className="tabular-nums">Close {formatPrice(point.close, currency)}</p>
    </div>
  );
}

export function SecurityClosesChart({
  points,
  currency,
}: {
  points: ClosePoint[];
  currency: Currency;
}) {
  const data = points.map((point) => ({ ...point, value: Number(point.close) }));
  const first = points[0];
  const last = points.at(-1);
  if (!first || !last) return <EmptyChart />;
  return (
    <div
      role="img"
      aria-label={`Daily close area chart. From ${formatMonthDay(first.date)} to ${formatMonthDay(last.date)}, the latest close is ${formatPrice(last.close, currency)}. All values are in the table below.`}
      className="h-64 w-full"
    >
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 16, bottom: 0, left: 0 }}>
          <CartesianGrid stroke="var(--border)" vertical={false} />
          <XAxis
            dataKey="date"
            tickFormatter={(date: string) => formatMonthDay(date)}
            tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }}
            tickLine={false}
            axisLine={{ stroke: 'var(--border)' }}
            minTickGap={24}
          />
          <YAxis
            domain={['auto', 'auto']}
            tickFormatter={(value: number) => value.toLocaleString('en-US')}
            tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }}
            tickLine={false}
            axisLine={false}
            width={64}
          />
          <Tooltip
            content={(props) => <CloseTooltip {...props} currency={currency} />}
            cursor={{ stroke: 'var(--border)' }}
          />
          <Area
            dataKey="value"
            stroke="var(--chart-series-1)"
            fill="var(--chart-series-1)"
            fillOpacity={0.15}
            strokeWidth={2}
            dot={points.length <= 31}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
