// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/chart/
import { useEffect, useId, useRef, useState } from 'react';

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
// Shift with an arrow key to extend; Escape or "Clear" ends the brush. A finger that moves scrolls the page, as anywhere
// else, so on a touch screen a tap picks a bar and a second tap extends to it (#356). The selected period is also written out in a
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
  variant = 'bars',
  showTotal = true,
  className,
}: {
  title: string;
  data: ChartPoint[];
  /** The narrowed period as bar positions, both ends included; `null` is the whole chart. */
  range: BrushRange | null;
  onRangeChange: (range: BrushRange | null) => void;
  format?: ((value: number) => string) | undefined;
  /** `line` draws the values as a line through one dot per position; brushing works the same. Default `bars`. */
  variant?: 'bars' | 'line' | undefined;
  /** `false` leaves the sum out of the status line, for values that cannot be added (a lab result, a weight). Default `true`. */
  showTotal?: boolean | undefined;
  className?: string | undefined;
}) {
  const captionId = useId();
  const [anchor, setAnchor] = useState<number | null>(null);
  const dragging = useRef(false);
  const touching = useRef(false);
  // The bar picked by a tap that the next tap extends from.
  const tapped = useRef<number | null>(null);
  // A drag also ends when the button is released outside the chart, or when the browser takes the pointer for scrolling.
  useEffect(() => {
    const end = () => {
      dragging.current = false;
    };
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
    return () => {
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
    };
  }, []);
  const axisMax = niceMax(data.map((p) => p.value ?? 0));
  const { count, sum } = brushTotals(data, range);
  const select = (from: number, to: number) => onRangeChange(ordered(from, to));
  const tap = (i: number, shift: boolean) => {
    if (shift && anchor !== null) {
      tapped.current = null;
      select(anchor, i);
      return;
    }
    const from = tapped.current;
    // Only while that bar is still the whole range: after "Clear", a drag or a change by the app a tap starts again.
    const extend = from !== null && range?.start === from && range.end === from;
    tapped.current = extend ? null : i;
    if (!extend) setAnchor(i);
    select(extend ? from : i, i);
  };
  const unit = variant === 'line' ? 'point' : 'bar';
  const noun = `${unit}${count === 1 ? '' : 's'}`;
  const totalText = showTotal ? `, total ${format(sum)}` : '';
  const textOf = () =>
    range
      ? `${data[range.start]?.label} to ${data[range.end]?.label}: ${count} ${noun}${totalText}`
      : `All ${count} ${unit}s${totalText}`;
  // The line runs through the middle of each column, so it lines up with the buttons and the labels.
  const segments: string[] = [];
  let open: string[] = [];
  data.forEach((point, i) => {
    if (point.value === null) {
      if (open.length > 0) segments.push(open.join(' '));
      open = [];
      return;
    }
    open.push(
      `${(((i + 0.5) / data.length) * 100).toFixed(2)},${((1 - share(point.value, axisMax)) * 100).toFixed(2)}`,
    );
  });
  if (open.length > 0) segments.push(open.join(' '));
  // Up to 11 points fit a phone and every one is labelled. Above that a label gets as many columns as its text needs in the
  // narrowest layout (28px a column, about 7px a character); the bars between are named by their buttons and the status line.
  const longest = Math.max(...data.map((p) => p.label.length), 1);
  const labelStep = data.length > 11 ? Math.ceil((longest * 7) / 28) : 1;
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
    >
      <figcaption id={captionId} className="text-body-sm font-medium">
        {title}
      </figcaption>
      {/* Bars keep a width a finger can hit. With more than fit, this part scrolls sideways and the page does not (#357). The
          padding leaves room for the focus ring. */}
      <div data-slot="brush-scroll" className="overflow-x-auto px-1 pt-1">
        <div style={{ minWidth: `${data.length * 1.75 - 0.25}rem` }}>
          <div
            role="group"
            aria-label={`${title}: pick a period`}
            className="relative flex h-48 items-end gap-1 border-b border-border"
          >
            {variant === 'line' ? (
              <svg
                aria-hidden="true"
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                className="pointer-events-none absolute inset-0 size-full"
              >
                {segments.map((points) => (
                  <polyline
                    key={points}
                    points={points}
                    fill="none"
                    className="stroke-primary"
                    strokeWidth={2}
                    vectorEffect="non-scaling-stroke"
                  />
                ))}
              </svg>
            ) : null}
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
                    'group relative flex h-full min-w-6 flex-1 touch-pan-x touch-pan-y items-end rounded-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50',
                    inside && 'bg-accent',
                  )}
                  onPointerDown={(event) => {
                    touching.current = event.pointerType === 'touch';
                    if (touching.current) return;
                    dragging.current = true;
                    // A pen is captured by its first bar; release it so the drag can enter the others.
                    event.currentTarget.releasePointerCapture?.(event.pointerId);
                    const from = event.shiftKey && anchor !== null ? anchor : i;
                    if (!event.shiftKey || anchor === null) setAnchor(i);
                    select(from, i);
                  }}
                  onPointerEnter={(event) => {
                    if (event.buttons === 0) dragging.current = false;
                    if (dragging.current && anchor !== null) select(anchor, i);
                  }}
                  onClick={(event) => {
                    // A mouse or pen has picked the bar on pointerdown. A tap, Enter, Space or a screen reader has not (`detail` is 0
                    // without a pointer), and a finger that scrolled sends no click.
                    if (touching.current || event.detail === 0) tap(i, event.shiftKey);
                  }}
                  onKeyDown={(event) => {
                    if (event.key === 'Escape') {
                      setAnchor(null);
                      onRangeChange(null);
                      return;
                    }
                    const step =
                      event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
                    if (step === 0) return;
                    event.preventDefault();
                    const next = Math.min(data.length - 1, Math.max(0, i + step));
                    if (event.shiftKey) {
                      const from = anchor ?? i;
                      setAnchor(from);
                      select(from, next);
                    }
                    event.currentTarget.parentElement
                      ?.querySelector<HTMLElement>(`[data-index="${next}"]`)
                      ?.focus();
                  }}
                >
                  {variant === 'line' ? (
                    point.value === null ? null : (
                      <span
                        aria-hidden="true"
                        data-slot="brush-dot"
                        className={cn(
                          'absolute left-1/2 size-2.5 -translate-x-1/2 translate-y-1/2 rounded-full bg-primary',
                          inside || !range ? '' : 'opacity-40',
                        )}
                        style={{ bottom: `${share(point.value, axisMax) * 100}%` }}
                      />
                    )
                  ) : (
                    <span
                      aria-hidden="true"
                      className={cn(
                        'block w-full rounded-t-sm bg-primary',
                        inside || !range ? '' : 'opacity-40',
                      )}
                      style={{ height: `${share(point.value ?? 0, axisMax) * 100}%` }}
                    />
                  )}
                </button>
              );
            })}
          </div>
          <div
            aria-hidden="true"
            className="mt-2 grid gap-1 text-meta text-muted-foreground"
            style={{ gridTemplateColumns: `repeat(${data.length}, minmax(0, 1fr))` }}
          >
            {data.map((point, i) =>
              i % labelStep === 0 ? (
                <span
                  key={`${point.label}-${i}`}
                  className={cn('truncate', labelStep === 1 && 'text-center')}
                  style={{ gridColumn: `span ${Math.min(labelStep, data.length - i)}` }}
                >
                  {i + labelStep <= data.length ? point.label : ''}
                </span>
              ) : null,
            )}
          </div>
        </div>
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
