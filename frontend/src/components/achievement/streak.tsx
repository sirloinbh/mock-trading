// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/achievement/
import { FlameIcon } from 'lucide-react';
import type * as React from 'react';

import { cn } from '../../lib/utils';

// Consecutive days in a row (UI Pattern Atlas: streak). The count and the word are text, so the state never depends on the
// flame or a color: "5 day streak", "No streak" at 0, and "Best 12" when `best` is given. `note` is one short line under it
// (for example "Log today to keep it"). `week` shows the last days as a row of marks, oldest first, each with a spoken
// "done" or "missed". The streak is not an animation and needs no reduced-motion handling.
function Streak({
  count,
  best,
  unit = 'day',
  note,
  week,
  className,
  ...props
}: Omit<React.ComponentProps<'div'>, 'children'> & {
  /** Consecutive units done, 0 or more. */
  count: number;
  best?: number | undefined;
  /** Singular word for one unit; an "s" is added for other counts. */
  unit?: string | undefined;
  note?: React.ReactNode | undefined;
  /** The last days, oldest first: true when done. */
  week?: boolean[] | undefined;
}) {
  const safe = Math.max(0, Math.floor(count));
  const text = safe === 0 ? 'No streak' : `${safe} ${unit}${safe === 1 ? '' : 's'} streak`;
  return (
    <div
      data-slot="streak"
      data-active={safe > 0}
      className={cn('grid gap-1', className)}
      {...props}
    >
      <p className="flex items-center gap-2 text-body font-semibold">
        <FlameIcon
          aria-hidden="true"
          className={cn('size-5', safe > 0 ? 'text-warning' : 'text-muted-foreground')}
        />
        <span>{text}</span>
        {best !== undefined ? (
          <span className="text-body-sm font-normal text-muted-foreground">Best {best}</span>
        ) : null}
      </p>
      {week && week.length > 0 ? (
        <ul data-slot="streak-week" className="m-0 flex list-none gap-2 p-0">
          {week.map((done, i) => (
            <li
              key={i}
              data-done={done}
              className={cn(
                'size-3 rounded-full border',
                done ? 'border-success bg-success' : 'border-border bg-transparent',
              )}
            >
              <span className="sr-only">{done ? 'Done' : 'Missed'}</span>
            </li>
          ))}
        </ul>
      ) : null}
      {note ? <p className="text-body-sm text-muted-foreground">{note}</p> : null}
    </div>
  );
}

export { Streak };
