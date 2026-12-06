import { useState } from 'react';

import { ChartBoundary } from './chart-boundary';
import { Button } from './components/ui/button';
import { SegmentedControl } from './components/ui/segmented-control';
import { lazyChart } from './lazy-chart';
import { serviceToday } from './lib/format';
import { useApiQuery } from './lib/query';
import { formatMonthDay, formatPrice } from './quote-format';

// #38 A security's stored daily closes before the order form, with 1M, 3M and 1Y chips. Only the close is stored
// (no open, high or low), so this is an area, not candles. Days without a close are shown as they are: not drawn
// and not filled in; the table lists every stored day.

type Currency = 'KRW' | 'USD';
type Period = '1m' | '3m' | '1y';
type Closes = { currency: Currency; closes: { date: string; close: string }[] };

const periods: { value: Period; label: string; months: number }[] = [
  { value: '1m', label: '1M', months: 1 },
  { value: '3m', label: '3M', months: 3 },
  { value: '1y', label: '1Y', months: 12 },
];

const chart = lazyChart(() =>
  import('./security-closes-chart').then((module) => module.SecurityClosesChart),
);

/** "2026-11-10" minus `months` months, as YYYY-MM-DD (the day is clamped, so 3-31 minus 1 is 2-28). */
function monthsBefore(date: string, months: number) {
  const year = Number(date.slice(0, 4));
  const month = Number(date.slice(5, 7)) - 1 - months;
  const target = new Date(Date.UTC(year, month, 1));
  const lastDay = new Date(
    Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0),
  ).getUTCDate();
  target.setUTCDate(Math.min(Number(date.slice(8, 10)), lastDay));
  return target.toISOString().slice(0, 10);
}

export function SecurityCloses({ securityId, title }: { securityId: number; title: string }) {
  const [period, setPeriod] = useState<Period>('3m');
  const [attempt, setAttempt] = useState(0);
  const months = periods.find((item) => item.value === period)?.months ?? 3;
  const from = monthsBefore(serviceToday(), months);
  const read = useApiQuery<Closes>(
    ['security-closes', securityId, from],
    `/api/prices/securities/${securityId}/closes?from=${from}`,
  );
  const points = read.data?.closes ?? [];
  const currency = read.data?.currency ?? 'KRW';

  return (
    <section aria-label={`${title} price history`} className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-body font-semibold">Daily closes</h3>
        <SegmentedControl
          label="Period"
          options={periods}
          value={period}
          onValueChange={setPeriod}
        />
      </div>
      {read.isError && !read.data ? (
        <div className="flex flex-wrap items-center gap-3">
          <p role="alert" className="text-body-sm text-destructive">
            Could not load the daily closes
          </p>
          <Button type="button" variant="outline" size="sm" onClick={() => void read.refetch()}>
            Try again
          </Button>
        </div>
      ) : !read.data ? (
        <p role="status" className="text-body-sm text-muted-foreground">
          Loading the daily closes
        </p>
      ) : points.length === 0 ? (
        <p className="text-body-sm text-muted-foreground">No closes are stored for this period.</p>
      ) : (
        <>
          <ChartBoundary
            chart={chart}
            message="Could not load the chart. Check the values in the table below."
            key={`${period}:${attempt}`}
            onRetry={() => setAttempt((n) => n + 1)}
          >
            <chart.Chart points={points} currency={currency} />
          </ChartBoundary>
          <p className="text-caption text-muted-foreground">
            Only the daily close is stored. Days without a close (weekends, holidays, missing data)
            are not drawn or filled in.
          </p>
          <details className="rounded-xl border px-4 py-3">
            <summary className="cursor-pointer text-body-sm font-medium">View as table</summary>
            <table className="mt-2 w-full text-body-sm">
              <caption className="sr-only">Daily close by date</caption>
              <thead>
                <tr className="border-b text-left text-muted-foreground">
                  <th scope="col" className="py-2 font-medium">
                    Date
                  </th>
                  <th scope="col" className="py-2 text-right font-medium">
                    Close
                  </th>
                </tr>
              </thead>
              <tbody>
                {[...points].reverse().map((point) => (
                  <tr key={point.date} className="border-b last:border-b-0">
                    <th
                      scope="row"
                      className="py-2 text-left font-normal whitespace-nowrap tabular-nums"
                    >
                      {formatMonthDay(point.date)}
                    </th>
                    <td className="py-2 text-right tabular-nums">
                      {formatPrice(point.close, currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        </>
      )}
    </section>
  );
}
