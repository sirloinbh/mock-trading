// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/chart/
import { Component, type ReactNode, useId, useState } from 'react';

import { cn } from '../../lib/utils';
import { Button } from '../ui/button';
import {
  type Axis,
  axisOf,
  type ChartPoint,
  type ChartSeries,
  type ChartStatus,
  formatValue,
  position,
  resolveSeries,
  runs,
  totals,
} from './chart-data';
import { lookOf } from './chart-looks';

// Small charts drawn without a charting library (#1176, #155): line, area, bar and stacked bar, with one or more series,
// a fixed or non-zero axis, gaps, a range band, status colours and a tooltip. Labels are HTML text, so the 12px floor
// holds at every width, and colors come from the theme tokens, so light and dark need no extra code. Every chart is a
// figure with a caption and the same values as a table: the table is read by screen readers (or shown, with
// `showTable`), and ChartBoundary shows it when the chart cannot be drawn. The drawn part is hidden from screen readers,
// so values are not read twice; the tooltip follows the pointer (mouse, touch and pen).

const statusBar: Record<ChartStatus, string | undefined> = {
  normal: undefined,
  warning: 'bg-warning',
  destructive: 'bg-destructive',
};

type ChartData = {
  /** One series: the points. */
  data?: ChartPoint[] | undefined;
  /** Several series that share the labels of the first one. Use either `data` or `series`. */
  series?: ChartSeries[] | undefined;
  /** Name of the value column in the table for `data`, for example "Minutes". */
  valueLabel?: string | undefined;
};

type ChartProps = ChartData & {
  /** What the chart shows; the figure caption and the table caption. */
  title: string;
  /** Fix the bottom of the value axis. Default: 0, or the lowest value when it is negative. */
  min?: number | undefined;
  /** Fix the top of the value axis. Default: a round number above the largest value. */
  max?: number | undefined;
  /** How a value reads on the axis, in the tooltip and in the table, for example `(v) => v + '%'`. */
  format?: ((value: number) => string) | undefined;
  /** A shaded range across the plot, for example a reference range. */
  band?: { from: number; to: number; label?: string | undefined } | undefined;
  /** Show the table under the chart in a disclosure instead of keeping it for screen readers only. */
  showTable?: boolean | undefined;
  className?: string | undefined;
};

function cellText(point: ChartPoint | undefined, format: (value: number) => string) {
  if (!point || point.value === null) return '—';
  return point.note ? `${format(point.value)} (${point.note})` : format(point.value);
}

function ChartTable({
  caption,
  data,
  series,
  valueLabel = 'Value',
  format = formatValue,
  className,
}: ChartData & {
  caption: string;
  format?: ((value: number) => string) | undefined;
  className?: string | undefined;
}) {
  const resolved = resolveSeries({ data, series, valueLabel });
  return (
    <table data-slot="chart-table" className={cn('text-body-sm', className)}>
      <caption className="text-left text-muted-foreground">{caption}</caption>
      <thead>
        <tr>
          <th scope="col" className="pr-4 text-left font-medium">
            Label
          </th>
          {resolved.series.map((s, i) => (
            <th
              key={`${s.name}-${i}`}
              scope="col"
              className="pr-4 text-right font-medium last:pr-0"
            >
              {s.name}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {resolved.categories.map((label, i) => (
          <tr key={`${label}-${i}`}>
            <th scope="row" className="pr-4 text-left font-normal">
              {label}
            </th>
            {resolved.series.map((s, k) => (
              <td key={`${s.name}-${k}`} className="pr-4 text-right last:pr-0">
                {cellText(s.data[i], format)}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Legend({ series }: { series: ChartSeries[] }) {
  return (
    <ul
      data-slot="chart-legend"
      className="flex flex-wrap gap-x-4 gap-y-1 text-meta text-muted-foreground"
    >
      {series.map((s, i) => (
        <li key={`${s.name}-${i}`} className="flex items-center gap-2">
          <span aria-hidden="true" className={cn('size-2.5', lookOf(i).bar, lookOf(i).shape)} />
          {s.name}
        </li>
      ))}
    </ul>
  );
}

type Kind = 'line' | 'area' | 'bar' | 'stacked-bar';

/** The shared drawing: value axis, optional band, the marks of each kind, x labels and a pointer tooltip. */
function Plot({
  kind,
  categories,
  series,
  axis,
  format,
  band,
}: {
  kind: Kind;
  categories: string[];
  series: ChartSeries[];
  axis: Axis;
  format: (value: number) => string;
  band?: ChartProps['band'] | undefined;
}) {
  const [active, setActive] = useState<number | null>(null);
  const count = categories.length;
  const x = (i: number) => ((i + 0.5) / count) * 100;
  const y = (value: number) => 100 - position(value, axis) * 100;
  const mid = (axis.lo + axis.hi) / 2;
  const step = Math.ceil(count / 8);
  const stacked = kind === 'stacked-bar';
  // 4px beside a bar while columns are wide. With many points the space shrinks with the column, so the bars keep their
  // width: 84 columns of fixed padding alone would be wider than a phone (#357).
  const barSpace = `min(4px, ${15 / count}%)`;

  const marks =
    kind === 'line' || kind === 'area' ? (
      <>
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="absolute inset-0 size-full overflow-visible"
          focusable="false"
        >
          {series.map((s, k) =>
            runs(s.data.map((p) => p.value)).map((run) => {
              const line = run
                .map((i, n) => `${n === 0 ? 'M' : 'L'}${x(i)},${y(s.data[i]?.value ?? 0)}`)
                .join(' ');
              const base = y(axis.lo);
              return (
                <g key={`${k}-${run[0]}`}>
                  {kind === 'area' && run.length > 1 ? (
                    <path
                      d={`${line} L${x(run[run.length - 1] ?? 0)},${base} L${x(run[0] ?? 0)},${base} Z`}
                      className={lookOf(k).fill}
                    />
                  ) : null}
                  <path
                    d={line}
                    fill="none"
                    className={lookOf(k).line}
                    strokeWidth={2}
                    strokeDasharray={lookOf(k).dash}
                    vectorEffect="non-scaling-stroke"
                  />
                </g>
              );
            }),
          )}
        </svg>
        {series.map((s, k) =>
          s.data.map((point, i) =>
            point.value === null ? null : (
              <span
                key={`${k}-${i}`}
                className={cn(
                  'absolute size-2.5 -translate-x-1/2 translate-y-1/2',
                  (point.status && statusBar[point.status]) ?? lookOf(k).bar,
                  lookOf(k).shape,
                )}
                style={{ left: `${x(i)}%`, bottom: `${100 - y(point.value)}%` }}
              />
            ),
          ),
        )}
      </>
    ) : (
      <div className="absolute inset-0 flex">
        {categories.map((label, i) => (
          <div
            key={`${label}-${i}`}
            className={cn(
              'flex h-full min-w-0 flex-1 items-end',
              stacked ? 'justify-center' : 'gap-[min(4px,15%)]',
            )}
            style={{ paddingInline: barSpace }}
          >
            {stacked ? (
              <div className="flex h-full w-full max-w-16 min-w-px flex-col-reverse justify-start">
                {series.map((s, k) => {
                  const value = s.data[i]?.value ?? 0;
                  return value > 0 ? (
                    <div
                      key={k}
                      data-slot="chart-bar"
                      className={cn(
                        'w-full first:rounded-b-none last:rounded-t-sm',
                        (s.data[i]?.status && statusBar[s.data[i]?.status]) ?? lookOf(k).bar,
                      )}
                      style={{ height: `${(value / (axis.hi - axis.lo)) * 100}%` }}
                    />
                  ) : null;
                })}
              </div>
            ) : (
              series.map((s, k) => {
                const point = s.data[i];
                return point && point.value !== null ? (
                  <div
                    key={k}
                    data-slot="chart-bar"
                    className={cn(
                      'min-w-px flex-1 rounded-t-sm',
                      (point.status && statusBar[point.status]) ?? lookOf(k).bar,
                    )}
                    style={{ height: `${position(point.value, axis) * 100}%` }}
                  />
                ) : (
                  <div key={k} className="min-w-0 flex-1" />
                );
              })
            )}
          </div>
        ))}
      </div>
    );

  const pct = active === null ? 0 : x(active);
  return (
    <div className="grid grid-cols-[auto_1fr] gap-x-2">
      <div className="flex h-44 flex-col justify-between text-right text-meta text-muted-foreground">
        <span>{format(axis.hi)}</span>
        <span>{format(mid)}</span>
        <span>{format(axis.lo)}</span>
      </div>
      <div
        className="relative h-44 min-w-0 border-b border-l border-border"
        onPointerLeave={() => setActive(null)}
      >
        {band ? (
          <div
            data-slot="chart-band"
            className="absolute inset-x-0 bg-muted"
            style={{
              bottom: `${position(band.from, axis) * 100}%`,
              height: `${(position(band.to, axis) - position(band.from, axis)) * 100}%`,
            }}
          >
            {band.label ? (
              <span className="absolute top-0 right-1 text-meta text-muted-foreground">
                {band.label}
              </span>
            ) : null}
          </div>
        ) : null}
        {active === null ? null : (
          <div
            aria-hidden="true"
            className="absolute inset-y-0 bg-muted/60"
            style={{ left: `${(active / count) * 100}%`, width: `${100 / count}%` }}
          />
        )}
        {marks}
        <div className="absolute inset-0 flex">
          {categories.map((label, i) => (
            <div
              key={`${label}-${i}`}
              data-slot="chart-hit"
              className="h-full min-w-0 flex-1"
              onPointerEnter={() => setActive(i)}
              onPointerDown={() => setActive(i)}
            />
          ))}
        </div>
        {active === null ? null : (
          <div
            data-slot="chart-tooltip"
            className="pointer-events-none absolute top-1 z-10 w-max max-w-48 rounded-md border border-border bg-popover px-2 py-2 text-meta text-popover-foreground shadow-md"
            style={{ left: `${pct}%`, transform: `translateX(-${pct}%)` }}
          >
            <div className="font-medium">{categories[active]}</div>
            {series.map((s, k) => (
              <div key={k} className="flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className={cn('size-2 shrink-0', lookOf(k).bar, lookOf(k).shape)}
                />
                <span className="min-w-0 truncate">{series.length > 1 ? `${s.name}: ` : ''}</span>
                <span>{cellText(s.data[active], format)}</span>
              </div>
            ))}
            {stacked && series.length > 1 ? (
              <div className="mt-1 border-t border-border pt-1">
                Total: {format(series.reduce((sum, s) => sum + (s.data[active]?.value ?? 0), 0))}
              </div>
            ) : null}
          </div>
        )}
      </div>
      <span aria-hidden="true" />
      <div className="mt-1 flex">
        {/* Every nth label gets the width of n columns, so it stays readable when one column is a few px wide (#357). */}
        {categories.map((label, i) =>
          i % step === 0 ? (
            <span
              key={`${label}-${i}`}
              className={cn(
                'min-w-0 truncate text-meta text-muted-foreground',
                step === 1 && 'text-center',
              )}
              style={{ flex: `${Math.min(step, count - i)} 1 0%` }}
            >
              {i + step <= count ? label : ''}
            </span>
          ) : null,
        )}
      </div>
    </div>
  );
}

function ChartFrame({
  kind,
  title,
  data,
  series,
  valueLabel,
  min,
  max,
  format = formatValue,
  band,
  showTable = false,
  className,
}: ChartProps & { kind: Kind }) {
  const captionId = useId();
  const resolved = resolveSeries({ data, series, valueLabel });
  const values =
    kind === 'stacked-bar'
      ? totals(resolved.series, resolved.categories.length)
      : resolved.series.flatMap((s) =>
          s.data.map((p) => p.value).filter((v): v is number => v !== null),
        );
  const axis = axisOf(band ? [...values, band.to] : values, { min, max });
  const empty = resolved.categories.length === 0 || resolved.series.length === 0;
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
          {resolved.series.length > 1 ? <Legend series={resolved.series} /> : null}
          <div aria-hidden="true">
            <Plot
              kind={kind}
              categories={resolved.categories}
              series={resolved.series}
              axis={axis}
              format={format}
              band={band}
            />
          </div>
          {showTable ? (
            <details className="text-body-sm">
              <summary className="cursor-pointer py-2 text-muted-foreground">
                Show as a table
              </summary>
              <ChartTable caption={title} series={resolved.series} format={format} />
            </details>
          ) : (
            <ChartTable
              caption={title}
              series={resolved.series}
              format={format}
              className="sr-only"
            />
          )}
        </>
      )}
    </figure>
  );
}

/** Vertical bars from the bottom of the axis; several series sit side by side in each column. */
function BarChart(props: ChartProps) {
  return <ChartFrame kind="bar" {...props} />;
}

/** Bars that pile the series of each column on top of each other, with the total in the tooltip. Values must not be negative. */
function StackedBarChart(props: ChartProps) {
  return <ChartFrame kind="stacked-bar" {...props} />;
}

/** A line through the points, with a marker on each. A gap breaks the line. */
function LineChart(props: ChartProps) {
  return <ChartFrame kind="line" {...props} />;
}

/** A line chart with the area under each line tinted, for a total that grows or shrinks over time. */
function AreaChart(props: ChartProps) {
  return <ChartFrame kind="area" {...props} />;
}

/**
 * Catches a chart that throws (or whose lazy module fails to load). It shows a message that points to the table with
 * the same values, and a retry button. Pass `data` or `series` to show that table; without them only the message appears.
 */
class ChartBoundary extends Component<
  ChartData & {
    children: ReactNode;
    title?: string | undefined;
    format?: ((value: number) => string) | undefined;
  },
  { failed: boolean }
> {
  override state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override render() {
    if (!this.state.failed) return this.props.children;
    const { title = 'Chart', data, series, valueLabel, format } = this.props;
    const hasTable = Boolean(data ?? series);
    return (
      <div data-slot="chart-boundary" role="alert" className="flex flex-col gap-3">
        <p className="text-body-sm">
          The chart could not be drawn.{hasTable ? ' The same values are in the table below.' : ''}
        </p>
        <div>
          <Button type="button" variant="outline" onClick={() => this.setState({ failed: false })}>
            Try again
          </Button>
        </div>
        {hasTable && (
          <ChartTable
            caption={title}
            data={data}
            series={series}
            valueLabel={valueLabel}
            format={format}
          />
        )}
      </div>
    );
  }
}

export { AreaChart, BarChart, ChartBoundary, ChartTable, LineChart, StackedBarChart };
