// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/list/
import type * as React from 'react';

import { cn } from '../../lib/utils';
import { List } from './list';

// Records grouped by day or category (#150). Each group is a labelled section: a heading that sticks to the top of
// the scroll area while its rows pass under it, then a `List`. Put `ListItem` rows inside each group. The heading is a
// real heading (h3 by default; pass `level` to match the page), so a screen reader can jump from group to group.

type Level = 2 | 3 | 4;

function GroupedList({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div data-slot="grouped-list" className={cn('flex flex-col gap-4', className)} {...props} />
  );
}

function GroupedListGroup({
  label,
  count,
  level = 3,
  className,
  children,
  ...props
}: Omit<React.ComponentProps<'section'>, 'title'> & {
  /** The group name, for example a date or a category. */
  label: React.ReactNode;
  /** How many rows the group holds, shown beside the name. */
  count?: number | undefined;
  /** Heading level, 2 to 4. */
  level?: Level | undefined;
}) {
  const Heading = `h${level}` as const;
  return (
    <section data-slot="grouped-list-group" className={cn('flex flex-col', className)} {...props}>
      <Heading
        data-slot="grouped-list-heading"
        className="sticky top-0 z-10 border-b border-border bg-background px-1 py-2 text-body-sm font-semibold"
      >
        {label}
        {count === undefined ? null : (
          <>
            {' '}
            <span className="font-normal text-muted-foreground tabular-nums">({count})</span>
          </>
        )}
      </Heading>
      <List className="rounded-t-none border-t-0">{children}</List>
    </section>
  );
}

export { GroupedList, GroupedListGroup };
