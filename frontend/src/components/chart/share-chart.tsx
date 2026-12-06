// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/chart/
import { useId } from 'react';

import { cn } from '../../lib/utils';
import { type ChartPoint, formatValue, largestRemainder, sliceShares } from './chart-data';
import { lookOf } from './chart-looks';

// Shares of a whole (#158): a donut and a waffle. Both list every slice as text (name, value, percent), so the drawing
// is decoration (`aria-hidden`) and colour is never the only signal; slices also differ by marker shape in the list.
// More slices than `limit` (default 5, the number of theme colours) are merged into "Other". Values that are zero,
// negative or missing are left out. A treemap is not built: no app needs it (Atlas map, #150 note).

type ShareProps = {
  /** What the chart shows; the figure caption. */
  title: string;
  /** One point per slice. */
  data: ChartPoint[];
  format?: ((value: number) => string) | undefined;
  /** The most slices drawn, the rest merged into "Other". 2 to 5. */
  limit?: number | undefined;
  className?: string | undefined;
};

function useSlices({ data, limit }: Pick<ShareProps, 'data' | 'limit'>) {
  const slices = sliceShares(data, Math.min(5, Math.max(2, limit ?? 5)));
  return { slices, total: slices.reduce((sum, s) => sum + s.value, 0) };
}

function ShareList({
  slices,
  format,
}: {
  slices: ReturnType<typeof sliceShares>;
  format: (value: number) => string;
}) {
  return (
    <ul data-slot="share-list" className="flex flex-col gap-1 text-body-sm">
      {slices.map((slice, i) => (
        <li key={`${slice.label}-${i}`} className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className={cn('size-2.5 shrink-0', lookOf(i).bar, lookOf(i).shape)}
          />
          <span>{slice.label}</span>
          <span className="ml-auto text-muted-foreground tabular-nums">
            {format(slice.value)} ({slice.percent}%)
          </span>
        </li>
      ))}
    </ul>
  );
}

function ShareFrame({
  kind,
  title,
  className,
  empty,
  children,
}: {
  kind: string;
  title: string;
  className?: string | undefined;
  empty: boolean;
  children: React.ReactNode;
}) {
  const captionId = useId();
  return (
    <figure
      data-slot={`${kind}-chart`}
      aria-labelledby={captionId}
      className={cn('flex flex-col gap-3', className)}
    >
      <figcaption id={captionId} className="text-body-sm font-medium">
        {title}
      </figcaption>
      {empty ? <p className="text-body-sm text-muted-foreground">No data to show.</p> : children}
    </figure>
  );
}

const RADIUS = 40;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

function DonutChart({ title, data, format = formatValue, limit, className }: ShareProps) {
  const { slices, total } = useSlices({ data, limit });
  let offset = 0;
  return (
    <ShareFrame kind="donut" title={title} className={className} empty={slices.length === 0}>
      <div className="relative mx-auto w-full max-w-48">
        <svg
          viewBox="0 0 100 100"
          aria-hidden="true"
          className="block w-full -rotate-90"
          fill="none"
        >
          <circle cx={50} cy={50} r={RADIUS} strokeWidth={14} className="stroke-accent" />
          {slices.map((slice, i) => {
            const length = (slice.value / total) * CIRCUMFERENCE;
            const start = offset;
            offset += length;
            // A thin gap between slices keeps neighbours apart without relying on colour.
            const gap = slices.length > 1 ? Math.min(1.5, length / 2) : 0;
            return (
              <circle
                key={`${slice.label}-${i}`}
                data-slice={slice.label}
                cx={50}
                cy={50}
                r={RADIUS}
                strokeWidth={14}
                strokeDasharray={`${Math.max(0, length - gap)} ${CIRCUMFERENCE}`}
                strokeDashoffset={-start}
                className={lookOf(i).line}
              />
            );
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-title font-semibold tabular-nums">{format(total)}</span>
          <span className="text-caption text-muted-foreground">Total</span>
        </div>
      </div>
      <ShareList slices={slices} format={format} />
    </ShareFrame>
  );
}

function WaffleChart({ title, data, format = formatValue, limit, className }: ShareProps) {
  const { slices, total } = useSlices({ data, limit });
  // 100 squares, one per percent, so a slice's squares are its percent.
  const counts = largestRemainder(
    slices.map((s) => s.value),
    total,
    100,
  );
  const cells = counts.flatMap((count, i) => Array.from({ length: count }, () => i));
  return (
    <ShareFrame kind="waffle" title={title} className={className} empty={slices.length === 0}>
      <div aria-hidden="true" className="mx-auto grid w-full max-w-60 grid-cols-10 gap-1">
        {cells.map((slice, n) => (
          <span
            key={n}
            data-slice={slices[slice]?.label}
            className={cn(
              'aspect-square',
              lookOf(slice).bar,
              lookOf(slice).shape.replace('rotate-45', 'rounded-sm'),
            )}
          />
        ))}
      </div>
      <ShareList slices={slices} format={format} />
    </ShareFrame>
  );
}

export { DonutChart, WaffleChart };
