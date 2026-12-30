// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/list/
import type * as React from 'react';

import { cn } from '../../lib/utils';

// A history as a vertical timeline (#150): an ordered list, newest or oldest first as the app passes it. Each entry has
// a time, a title and optional detail; the dot and the line are decoration, so the order and the words carry the
// meaning. `tone` colours the dot, and `status` says the same in words for a screen reader.

type Tone = 'default' | 'success' | 'warning' | 'destructive';

const dotTone: Record<Tone, string> = {
  default: 'bg-muted-foreground',
  success: 'bg-success',
  warning: 'bg-warning',
  destructive: 'bg-destructive',
};

function Timeline({ className, ...props }: React.ComponentProps<'ol'>) {
  return <ol data-slot="timeline" className={cn('flex flex-col', className)} {...props} />;
}

function TimelineItem({
  title,
  time,
  dateTime,
  tone = 'default',
  status,
  className,
  children,
  ...props
}: Omit<React.ComponentProps<'li'>, 'title'> & {
  title: React.ReactNode;
  /** The time as shown, for example "Nov 12, 18:30". */
  time?: React.ReactNode | undefined;
  /** The machine-readable time for `<time>`, for example "2026-11-12T18:30". */
  dateTime?: string | undefined;
  tone?: Tone | undefined;
  /** The tone in words for a screen reader, for example "Failed". Not shown. */
  status?: string | undefined;
}) {
  return (
    <li
      data-slot="timeline-item"
      className={cn(
        'relative flex gap-3 pb-6 last:pb-0',
        // The line runs from this dot to the next one.
        'before:absolute before:top-3 before:bottom-0 before:left-[5px] before:w-px before:bg-border last:before:hidden',
        className,
      )}
      {...props}
    >
      <span
        aria-hidden
        data-tone={tone}
        className={cn('relative mt-1 size-3 shrink-0 rounded-full', dotTone[tone])}
      />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex flex-wrap items-baseline gap-x-3 text-body-sm">
          <span className="font-medium">
            {status ? <span className="sr-only">{status}: </span> : null}
            {/* The title has its own element: page translation replaces bare text, and React cannot insert the status before it then (#340). */}
            <span>{title}</span>
          </span>
          {time === undefined ? null : (
            <time dateTime={dateTime} className="text-muted-foreground tabular-nums">
              {time}
            </time>
          )}
        </div>
        {children ? <div className="text-body-sm text-muted-foreground">{children}</div> : null}
      </div>
    </li>
  );
}

export { Timeline, TimelineItem };
