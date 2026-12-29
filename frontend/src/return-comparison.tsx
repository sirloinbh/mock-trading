import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './components/ui/card';
import { Notice } from './components/ui/notice';
import { SegmentedControl } from './components/ui/segmented-control';
import { formatDecimal, formatWon, signedPercent } from './format';
import { serviceToday } from './lib/format';
import { apiKey, useApiQuery } from './lib/query';
import { useNotice } from './lib/use-notice';
import { useLoadError } from './query-reads';
import { type Period, periodOptions as periods, usePeriod } from './return-period';

// #294 The mock account's time-weighted return for a period (user decision 2026-11-24: money added or taken out
// is not counted as a gain or a loss). The server does the calculation; this card shows it with the values it
// starts and ends from, and lines it up with what the same days would have earned at the Bank of Korea base rate and
// at two fixed yearly rates (user decision 2026-11-24).

type Benchmark = {
  id: string;
  name: string;
  annualPct: string | null;
  returnPct: string | null;
};
type AccountReturn = {
  startDate: string | null;
  endDate: string | null;
  startValueKrw: number | null;
  endValueKrw: number | null;
  netCashFlowKrw: number;
  days: number;
  returnPct: string | null;
};

/** "2026-11-10" minus `months` months, as YYYY-MM-DD (the day is clamped, so 3-31 minus 1 is 2-28). */
function monthsBefore(date: string, months: number) {
  const target = new Date(
    Date.UTC(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1 - months, 1),
  );
  const lastDay = new Date(
    Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0),
  ).getUTCDate();
  target.setUTCDate(Math.min(Number(date.slice(8, 10)), lastDay));
  return target.toISOString().slice(0, 10);
}

const signedWon = (amount: number) =>
  amount > 0 ? `+${formatWon(amount)}` : amount < 0 ? `-${formatWon(-amount)}` : formatWon(0);

type Bar = { name: string; pct: number; text: string; account: boolean };

/**
 * The account's return and each benchmark's as bars from one zero line, gains to the right and losses to the left
 * (#149), each with its name and value written above it (no legend to decode). A benchmark with no rate yet has no bar. The tables under the bars are the same numbers.
 */
function ReturnBars({ account, benchmarks }: { account: string; benchmarks: Benchmark[] }) {
  const accountBar: Bar = {
    name: 'Your trades',
    pct: Number(account),
    text: signedPercent(account),
    account: true,
  };
  const bars: Bar[] = [
    accountBar,
    ...benchmarks.flatMap((item) =>
      item.returnPct === null
        ? []
        : [
            {
              name: item.name,
              pct: Number(item.returnPct),
              text: signedPercent(item.returnPct),
              account: false,
            },
          ],
    ),
  ];
  const best = bars.filter((bar) => !bar.account).sort((a, b) => b.pct - a.pct)[0];
  // One scale from the biggest loss (or zero) to the biggest gain (or zero); `zero` is where 0% sits on it, in percent.
  const low = Math.min(...bars.map((bar) => bar.pct), 0);
  const high = Math.max(...bars.map((bar) => bar.pct), 0);
  const span = Math.max(high - low, 0.01);
  const zero = (-low / span) * 100;
  const label = best
    ? `Return over the period: your trades ${accountBar.text}; the best benchmark is ${best.name} at ${best.text}. The same values are in the table below.`
    : `Return over the period: your trades ${accountBar.text}. No benchmark has a rate yet.`;
  return (
    <div role="img" aria-label={label} className="flex flex-col gap-3">
      {bars.map((bar) => (
        <div key={bar.name} aria-hidden className="flex flex-col gap-1.5 text-body-sm">
          <span className="flex justify-between gap-3">
            <span className={bar.account ? 'font-medium' : 'text-muted-foreground'}>
              {bar.name}
            </span>
            <span className="tabular-nums">{bar.text}</span>
          </span>
          {/* Its own full-width line, so the zero of every bar is at the same place whatever the texts are. */}
          <span className="relative h-3">
            {low < 0 ? (
              <span
                className="absolute -inset-y-1 w-px bg-muted-foreground"
                style={{ left: `${zero}%` }}
              />
            ) : null}
            <span
              data-testid="return-bar"
              className="absolute inset-y-0 min-w-0.5 rounded-sm"
              style={{
                ...(bar.pct < 0 ? { right: `${100 - zero}%` } : { left: `${zero}%` }),
                width: `${(Math.abs(bar.pct) / span) * 100}%`,
                background: bar.account
                  ? 'var(--chart-series-1)'
                  : 'var(--chart-series-2, var(--muted-foreground))',
              }}
            />
          </span>
        </div>
      ))}
    </div>
  );
}

/** Reloads with every mock change: its key starts with the mock key (`/api/mock`), like the other mock reads. */
export function ReturnComparison({ accountId }: { accountId: number }) {
  const [period, setPeriod] = usePeriod();
  const months = periods.find((item) => item.value === period)?.months ?? null;
  const from = months === null ? null : monthsBefore(serviceToday(), months);
  const path = `/api/mock/accounts/${accountId}/return${from ? `?from=${from}` : ''}`;
  const read = useApiQuery<{ account: AccountReturn; benchmarks: Benchmark[] }>(
    apiKey('/api/mock', 'accounts', accountId, 'return', period),
    path,
  );
  const notice = useNotice();
  useLoadError(read.error, notice.error, 'Could not load the return');
  const result = read.data?.account;
  const benchmarks = read.data?.benchmarks ?? [];

  return (
    <Card>
      <CardHeader>
        <CardTitle asHeading="h2">Return of your decisions</CardTitle>
        <CardDescription>
          The return of your trades, not of the money you add, next to what the same days would have
          earned elsewhere. A deposit or a withdrawal is not counted as a gain or a loss.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <SegmentedControl
          label="Return period"
          options={periods}
          value={period}
          onValueChange={(next: Period) => setPeriod(next)}
        />
        <Notice id="return-comparison-notice" notice={notice.notice} />
        {!result ? (
          notice.notice?.kind === 'error' ? null : (
            <p role="status" className="text-body-sm text-muted-foreground">
              Loading the return
            </p>
          )
        ) : result.returnPct === null ? (
          <p className="text-body-sm text-muted-foreground">
            No return yet for this period. It needs a saved value for a day after the start.
          </p>
        ) : (
          <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <dt className="text-body-sm text-muted-foreground">Time-weighted return</dt>
              <dd className="text-2xl font-semibold tabular-nums">
                {signedPercent(result.returnPct)}
              </dd>
            </div>
            <div>
              <dt className="text-body-sm text-muted-foreground">Period</dt>
              <dd className="tabular-nums">
                {result.startDate} to {result.endDate}
              </dd>
            </div>
            <div>
              <dt className="text-body-sm text-muted-foreground">Total assets at the start</dt>
              <dd className="tabular-nums">
                {result.startValueKrw === null ? '-' : formatWon(result.startValueKrw)}
              </dd>
            </div>
            <div>
              <dt className="text-body-sm text-muted-foreground">Total assets at the end</dt>
              <dd className="tabular-nums">
                {result.endValueKrw === null ? '-' : formatWon(result.endValueKrw)}
              </dd>
            </div>
            <div>
              <dt className="text-body-sm text-muted-foreground">Money added or taken out</dt>
              <dd className="tabular-nums">{signedWon(result.netCashFlowKrw)}</dd>
            </div>
          </dl>
        )}
        {result && result.returnPct !== null ? (
          <ReturnBars account={result.returnPct} benchmarks={benchmarks} />
        ) : null}
        {result && result.returnPct !== null ? (
          <table className="w-full text-body-sm">
            <caption className="sr-only">
              Return of your trades next to the benchmarks over the same days
            </caption>
            <thead>
              <tr className="border-b text-left text-muted-foreground">
                <th scope="col" className="py-2 font-medium">
                  Compared with
                </th>
                <th scope="col" className="py-2 text-right font-medium">
                  Per year
                </th>
                <th scope="col" className="py-2 text-right font-medium">
                  Return
                </th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-b">
                <th scope="row" className="py-2 text-left font-medium">
                  Your trades
                </th>
                <td className="py-2 text-right">-</td>
                <td className="py-2 text-right font-medium tabular-nums">
                  {signedPercent(result.returnPct)}
                </td>
              </tr>
              {benchmarks.map((item) => (
                <tr key={item.id} className="border-b last:border-b-0">
                  <th scope="row" className="py-2 text-left font-normal">
                    {item.name}
                  </th>
                  <td className="py-2 text-right tabular-nums">
                    {item.annualPct === null ? '-' : `${formatDecimal(item.annualPct)}%`}
                  </td>
                  <td className="py-2 text-right tabular-nums">
                    {item.returnPct === null ? 'No rate yet' : signedPercent(item.returnPct)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : null}
      </CardContent>
    </Card>
  );
}
