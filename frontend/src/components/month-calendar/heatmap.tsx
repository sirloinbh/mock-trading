// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/month-calendar/
import { useRef, useState } from 'react';

import { cn } from '../../lib/utils';
import { addDays, longDate, monthNames, weekdayNames, weekdayOf } from '../ui/date-fields';
import { bandLabels, bandLevel, maxBands } from './heatmap-bands';

const shades = [
  'bg-accent',
  'bg-primary/25',
  'bg-primary/50',
  'bg-primary/75',
  'bg-primary',
] as const;

// A calendar heatmap (#18): one square per day, shaded by how much happened. `values` maps a day (`YYYY-MM-DD`) to a
// number; `bands` is the ordered list of thresholds, so `[1, 3, 6]` makes four levels: 0, 1 to 2, 3 to 5 and 6 or more.
// Color is never the only signal: every square has an accessible label with its value, and a legend lists what each
// shade means in words. The grid scrolls sideways in its frame on a narrow screen.
//
// With `onSelect` (#156) the days become buttons in one grid: a single tab stop, arrow keys move by day (left, right)
// and week (up, down), Home and End jump to the first and last day, Enter or Space picks the day. The day under the
// pointer or focus is read out in a line under the grid, so a value never depends on a hover tooltip.

function Heatmap({
  values,
  bands,
  from,
  to,
  label,
  unit = '',
  weekStartsOn = 0,
  selected,
  onSelect,
  className,
}: {
  values: Record<string, number>;
  /** Ascending thresholds, at most 4 (five shades with the empty level). */
  bands: number[];
  /** First and last day shown; the grid is whole weeks around them. */
  from: string;
  to: string;
  /** What the heatmap shows, for example "Workouts per day". Names the region. */
  label: string;
  /** Word after a value in a square's label, for example "workouts". */
  unit?: string | undefined;
  weekStartsOn?: 0 | 1 | undefined;
  /** The picked day (`YYYY-MM-DD`), when days can be picked. */
  selected?: string | null | undefined;
  /** Makes the days buttons. Called with the day the user picks. */
  onSelect?: ((day: string) => void) | undefined;
  className?: string | undefined;
}) {
  const [active, setActive] = useState<string | null>(null);
  const grid = useRef<HTMLDivElement>(null);
  const levels = bands.slice(0, maxBands);
  const start = addDays(from, -((weekdayOf(from) - weekStartsOn + 7) % 7));
  const total = Math.max(1, Math.ceil((daysBetween(start, to) + 1) / 7));
  const weeks = Array.from({ length: total }, (_, w) =>
    Array.from({ length: 7 }, (_, d) => addDays(start, w * 7 + d)),
  );
  const labels = bandLabels(levels);
  const textOf = (day: string) => `${longDate(day)}: ${values[day] ?? 0}${unit ? ` ${unit}` : ''}`;
  const readout = active ?? (selected && selected >= from && selected <= to ? selected : null);
  // The tab stop: the picked day, else the last day with data in range, else the last day.
  const stop = selected && selected >= from && selected <= to ? selected : to;
  const move = (day: string, key: string) => {
    const step: Record<string, number> = {
      ArrowLeft: -1,
      ArrowRight: 1,
      ArrowUp: -7,
      ArrowDown: 7,
    };
    let next: string;
    if (key === 'Home') next = from;
    else if (key === 'End') next = to;
    else if (key in step) next = addDays(day, step[key] ?? 0);
    else return false;
    if (next < from) next = from;
    if (next > to) next = to;
    setActive(next);
    grid.current?.querySelector<HTMLElement>(`[data-day="${next}"]`)?.focus();
    return true;
  };
  return (
    <figure data-slot="heatmap" className={cn('flex flex-col gap-2', className)}>
      <figcaption className="text-body-sm font-medium">{label}</figcaption>
      <div
        role="region"
        aria-label={label}
        tabIndex={onSelect ? undefined : 0}
        className="overflow-x-auto rounded-md outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        <div ref={grid} className="flex w-max gap-2">
          <div
            className="flex flex-col gap-1 pt-5 text-meta text-muted-foreground"
            aria-hidden="true"
          >
            {Array.from({ length: 7 }, (_, d) => (
              <span key={d} className="flex h-3.5 items-center">
                {d % 2 === 1 ? weekdayNames[(weekStartsOn + d) % 7]?.slice(0, 3) : ''}
              </span>
            ))}
          </div>
          <div className="flex gap-1">
            {weeks.map((week) => {
              const first = week.find((day) => day >= from && day.slice(8) === '01') ?? null;
              return (
                <div key={week[0]} className="flex flex-col gap-1">
                  <span
                    className="h-5 text-meta whitespace-nowrap text-muted-foreground"
                    aria-hidden="true"
                  >
                    {first ? monthNames[Number(first.slice(5, 7)) - 1]?.slice(0, 3) : ''}
                  </span>
                  {week.map((day) => {
                    const inRange = day >= from && day <= to;
                    if (!inRange) return <span key={day} className="size-3.5" aria-hidden="true" />;
                    const value = values[day];
                    const text = textOf(day);
                    const shade = cn('size-3.5 rounded-sm', shades[bandLevel(value, levels)]);
                    if (onSelect) {
                      const picked = selected === day;
                      return (
                        <button
                          key={day}
                          type="button"
                          aria-label={text}
                          aria-pressed={picked}
                          data-day={day}
                          data-level={bandLevel(value, levels)}
                          tabIndex={day === (active ?? stop) ? 0 : -1}
                          title={text}
                          onClick={() => onSelect(day)}
                          onFocus={() => setActive(day)}
                          onBlur={() => setActive(null)}
                          onMouseEnter={() => setActive(day)}
                          onMouseLeave={() => setActive(null)}
                          onKeyDown={(event) => {
                            if (move(day, event.key)) event.preventDefault();
                          }}
                          className={cn(
                            shade,
                            'cursor-pointer outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50',
                            picked && 'ring-2 ring-foreground',
                          )}
                        />
                      );
                    }
                    return (
                      <span
                        key={day}
                        role="img"
                        aria-label={text}
                        title={text}
                        data-level={bandLevel(value, levels)}
                        className={shade}
                      />
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>
      </div>
      {onSelect ? (
        <p data-slot="heatmap-readout" className="min-h-5 text-body-sm">
          {readout ? textOf(readout) : 'Pick a day to see its value'}
        </p>
      ) : null}
      <ul
        data-slot="heatmap-legend"
        className="flex flex-wrap items-center gap-x-3 gap-y-1 text-meta text-muted-foreground"
      >
        {labels.map((text, level) => (
          <li key={text} className="flex items-center gap-1">
            <span aria-hidden="true" className={cn('size-3.5 rounded-sm', shades[level])} />
            <span>
              {text}
              {unit ? ` ${unit}` : ''}
            </span>
          </li>
        ))}
      </ul>
    </figure>
  );
}

function daysBetween(a: string, b: string) {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);
}

export { Heatmap };
