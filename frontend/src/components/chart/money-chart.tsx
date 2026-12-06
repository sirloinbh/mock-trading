// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/chart/
import { useId } from 'react';

import { cn } from '../../lib/utils';
import {
  type Axis,
  axisOf,
  formatValue,
  position,
  waterfallBars,
  type WaterfallStep as Step,
} from './chart-data';

// Money flow and price history (#159): a waterfall (how a start value becomes an end value through gains and
// losses) and a candlestick (open, high, low and close per period). Like the other charts, the drawing is hidden from
// screen readers and the same numbers are a table, so values are never read twice and colour is never the only signal:
// a waterfall step also shows its sign, and a candle that closed up is hollow while one that closed down is filled.
// Labels are HTML text, so the 12px floor holds; the plot scrolls sideways in its frame on a narrow screen.

const PLOT_HEIGHT = 192;
const bottomOf = (axis: Axis, value: number) => `${position(value, axis) * 100}%`;

const signed = (value: number, format: (n: number) => string) =>
  value > 0 ? `+${format(value)}` : format(value);

function AxisLabels({ axis, format }: { axis: Axis; format: (n: number) => string }) {
  return (
    <div
      className="flex shrink-0 flex-col justify-between pr-2 text-right text-meta text-muted-foreground tabular-nums"
      style={{ height: PLOT_HEIGHT }}
    >
      <span>{format(axis.hi)}</span>
      <span>{format(axis.lo)}</span>
    </div>
  );
}

function Frame({
  kind,
  title,
  caption,
  empty,
  className,
  children,
  table,
}: {
  kind: string;
  title: string;
  caption: string;
  empty: boolean;
  className?: string | undefined;
  children: React.ReactNode;
  table: React.ReactNode;
}) {
  const captionId = useId();
  return (
    <figure
      data-slot={`${kind}-chart`}
      aria-labelledby={captionId}
      className={cn('flex flex-col gap-2', className)}
    >
      <figcaption id={captionId} className="text-body-sm font-medium">
        {title}
      </figcaption>
      {empty ? (
        <p className="text-body-sm text-muted-foreground">No data to show.</p>
      ) : (
        <>
          <div aria-hidden="true">{children}</div>
          <p className="text-meta text-muted-foreground">{caption}</p>
          {table}
        </>
      )}
    </figure>
  );
}

function WaterfallChart({
  title,
  steps,
  format = formatValue,
  className,
}: {
  title: string;
  steps: Step[];
  format?: ((value: number) => string) | undefined;
  className?: string | undefined;
}) {
  const bars = waterfallBars(steps.filter((s) => Number.isFinite(s.value)));
  const axis = axisOf(bars.flatMap((b) => [b.from, b.to]));
  return (
    <Frame
      kind="waterfall"
      title={title}
      empty={bars.length === 0}
      className={className}
      caption="Green steps add, red steps subtract, blue bars are totals; each step shows its sign."
      table={
        <table data-slot="chart-table" className="sr-only">
          <caption>{title}</caption>
          <thead>
            <tr>
              <th scope="col">Step</th>
              <th scope="col">Change</th>
              <th scope="col">Running total</th>
            </tr>
          </thead>
          <tbody>
            {bars.map((bar, i) => (
              <tr key={`${bar.label}-${i}`}>
                <th scope="row">{bar.label}</th>
                <td>{bar.total ? 'Total' : signed(bar.change, format)}</td>
                <td>{format(bar.to)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      }
    >
      <div className="flex">
        <AxisLabels axis={axis} format={format} />
        <div className="overflow-x-auto">
          <div className="flex w-max min-w-full items-start gap-2">
            {bars.map((bar, i) => {
              const low = Math.min(bar.from, bar.to);
              const high = Math.max(bar.from, bar.to);
              const tone = bar.total
                ? 'bg-primary'
                : bar.change >= 0
                  ? 'bg-success'
                  : 'bg-destructive';
              return (
                <div
                  key={`${bar.label}-${i}`}
                  data-step={bar.label}
                  className="flex w-12 flex-col items-center gap-1"
                >
                  <div
                    className="relative w-full border-b border-border bg-muted/40"
                    style={{ height: PLOT_HEIGHT }}
                  >
                    <span
                      className={cn('absolute inset-x-1 min-h-0.5 rounded-sm', tone)}
                      style={{
                        bottom: bottomOf(axis, low),
                        height: `${(position(high, axis) - position(low, axis)) * 100}%`,
                      }}
                    />
                  </div>
                  <span className="text-meta tabular-nums">
                    {bar.total ? format(bar.to) : signed(bar.change, format)}
                  </span>
                  <span className="text-center text-meta text-muted-foreground">{bar.label}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </Frame>
  );
}

type Candle = { label: string; open: number; high: number; low: number; close: number };

const valid = (c: Candle) =>
  [c.open, c.high, c.low, c.close].every(Number.isFinite) && c.high >= c.low;

function CandlestickChart({
  title,
  data,
  format = formatValue,
  className,
}: {
  title: string;
  data: Candle[];
  format?: ((value: number) => string) | undefined;
  className?: string | undefined;
}) {
  const candles = data.filter(valid);
  // A price axis does not start at zero: it spans the lows to the highs.
  const lows = candles.map((c) => c.low);
  const highs = candles.map((c) => c.high);
  const lo = Math.min(...lows);
  const hi = Math.max(...highs);
  const pad = (hi - lo || 1) * 0.05;
  const axis: Axis = { lo: lo - pad, hi: hi + pad };
  return (
    <Frame
      kind="candlestick"
      title={title}
      empty={candles.length === 0}
      className={className}
      caption="A hollow green candle closed up, a filled red candle closed down; the thin line is the high and the low."
      table={
        <table data-slot="chart-table" className="sr-only">
          <caption>{title}</caption>
          <thead>
            <tr>
              <th scope="col">Period</th>
              <th scope="col">Open</th>
              <th scope="col">High</th>
              <th scope="col">Low</th>
              <th scope="col">Close</th>
            </tr>
          </thead>
          <tbody>
            {candles.map((c, i) => (
              <tr key={`${c.label}-${i}`}>
                <th scope="row">{c.label}</th>
                <td>{format(c.open)}</td>
                <td>{format(c.high)}</td>
                <td>{format(c.low)}</td>
                <td>{format(c.close)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      }
    >
      <div className="flex">
        <AxisLabels axis={axis} format={format} />
        <div className="overflow-x-auto">
          <div className="flex w-max min-w-full items-start gap-2">
            {candles.map((c, i) => {
              const up = c.close >= c.open;
              const top = Math.max(c.open, c.close);
              const bottom = Math.min(c.open, c.close);
              return (
                <div
                  key={`${c.label}-${i}`}
                  data-candle={c.label}
                  data-direction={up ? 'up' : 'down'}
                  className="flex w-10 flex-col items-center gap-1"
                >
                  <div
                    className="relative w-full border-b border-border bg-muted/40"
                    style={{ height: PLOT_HEIGHT }}
                  >
                    <span
                      className={cn(
                        'absolute left-1/2 w-px -translate-x-1/2',
                        up ? 'bg-success' : 'bg-destructive',
                      )}
                      style={{
                        bottom: bottomOf(axis, c.low),
                        height: `${(position(c.high, axis) - position(c.low, axis)) * 100}%`,
                      }}
                    />
                    <span
                      className={cn(
                        'absolute inset-x-1 min-h-0.5 rounded-sm border-2',
                        up ? 'border-success bg-background' : 'border-destructive bg-destructive',
                      )}
                      style={{
                        bottom: bottomOf(axis, bottom),
                        height: `${(position(top, axis) - position(bottom, axis)) * 100}%`,
                      }}
                    />
                  </div>
                  <span className="text-meta text-muted-foreground">{c.label}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </Frame>
  );
}

export { CandlestickChart, WaterfallChart };
export type { Candle as CandlestickPoint };
