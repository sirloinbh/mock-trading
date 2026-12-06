// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/chart/
import { useId, useRef, useState } from 'react';

import { cn } from '../../lib/utils';
import { Button } from '../ui/button';
import {
  type BrushRange,
  brushTotals,
  type ChartPoint,
  formatValue,
  niceMax,
  share,
} from './chart-data';

// Chart brushing (#160): a bar chart you narrow to a period, so the list and totals below it follow. The app owns the
// range (`range` and `onRangeChange`) and filters its own list with it; `brushTotals` gives the count and sum. Each bar
// is a button, so every way in works: drag across bars, click one (Shift+click extends), or focus a bar and press
// Shift with an arrow key to extend; Escape or "Clear" ends the brush. The selected period is also written out in a
// status line, so nothing depends on colour or on seeing the drag.

const ordered = (a: number, b: number): BrushRange => ({
  start: Math.min(a, b),
  end: Math.max(a, b),
});

function BrushChart({
  title,
  data,
  range,
  onRangeChange,
  format = formatValue,
  className,
}: {
  title: string;
  data: ChartPoint[];
  /** The narrowed period as bar positions, both ends included; `null` is the whole chart. */
  range: BrushRange | null;
  onRangeChange: (range: BrushRange | null) => void;
  format?: ((value: number) => string) | undefined;
  className?: string | undefined;
}) {
  const captionId = useId();
  const [anchor, setAnchor] = useState<number | null>(null);
  const dragging = useRef(false);
  const axisMax = niceMax(data.map((p) => p.value ?? 0));
  const { count, sum } = brushTotals(data, range);
  const select = (from: number, to: number) => onRangeChange(ordered(from, to));
  const textOf = () =>
    range
      ? `${data[range.start]?.label} to ${data[range.end]?.label}: ${count} ${count === 1 ? 'bar' : 'bars'}, total ${format(sum)}`
      : `All ${count} bars, total ${format(sum)}`;
  if (data.length === 0) {
    return (
      <figure data-slot="brush-chart" className={cn('flex flex-col gap-2', className)}>
        <figcaption className="text-body-sm font-medium">{title}</figcaption>
        <p className="text-body-sm text-muted-foreground">No data to show.</p>
      </figure>
    );
  }
  return (
    <figure
      data-slot="brush-chart"
      aria-labelledby={captionId}
      className={cn('flex flex-col gap-2', className)}
      onPointerUp={() => {
        dragging.current = false;
      }}
    >
      <figcaption id={captionId} className="text-body-sm font-medium">
        {title}
      </figcaption>
      <div
        role="group"
        aria-label={`${title}: pick a period`}
        className="flex h-48 items-end gap-1 border-b border-border"
      >
        {data.map((point, i) => {
          const inside = range ? i >= range.start && i <= range.end : false;
          return (
            <button
              key={`${point.label}-${i}`}
              type="button"
              aria-pressed={inside}
              aria-label={`${point.label}: ${point.value === null ? 'no value' : format(point.value)}`}
              data-index={i}
              className={cn(
                'group relative flex h-full min-w-6 flex-1 touch-none items-end rounded-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50',
                inside && 'bg-accent',
              )}
              onPointerDown={(event) => {
                dragging.current = true;
                // A touch pointer is captured by its first bar; release it so the drag can enter the others.
                event.currentTarget.releasePointerCapture?.(event.pointerId);
                const from = event.shiftKey && anchor !== null ? anchor : i;
                if (!event.shiftKey || anchor === null) setAnchor(i);
                select(from, i);
              }}
              onPointerEnter={() => {
                if (dragging.current && anchor !== null) select(anchor, i);
              }}
              onKeyDown={(event) => {
                if (event.key === 'Escape') {
                  setAnchor(null);
                  onRangeChange(null);
                  return;
                }
                const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
                if (step === 0) return;
                event.preventDefault();
                const next = Math.min(data.length - 1, Math.max(0, i + step));
                if (event.shiftKey) {
                  const from = anchor ?? i;
                  setAnchor(from);
                  select(from, next);
                }
                (
                  event.currentTarget.parentElement?.children[next] as HTMLElement | undefined
                )?.focus();
              }}
            >
              <span
                aria-hidden="true"
                className={cn(
                  'block w-full rounded-t-sm bg-primary',
                  inside || !range ? '' : 'opacity-40',
                )}
                style={{ height: `${share(point.value ?? 0, axisMax) * 100}%` }}
              />
            </button>
          );
        })}
      </div>
      <div aria-hidden="true" className="flex gap-1 text-meta text-muted-foreground">
        {data.map((point, i) => (
          <span key={`${point.label}-${i}`} className="min-w-6 flex-1 truncate text-center">
            {point.label}
          </span>
        ))}
      </div>
      <div className="flex min-h-10 items-center justify-between gap-3">
        <p role="status" className="text-body-sm tabular-nums">
          {textOf()}
        </p>
        {range ? (
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setAnchor(null);
              onRangeChange(null);
            }}
          >
            Clear
          </Button>
        ) : null}
      </div>
    </figure>
  );
}

export { BrushChart };
export type { BrushRange };
