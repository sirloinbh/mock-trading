// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/long-list/
import * as React from 'react';

import { cn } from '../../lib/utils';

// A list of thousands of rows that draws only the ones in view (Atlas: virtualized-list). Every row has the same
// height (`rowHeight`, in px) and the list has a fixed `height`, so the rows in view are plain arithmetic and no
// package is needed. `overscan` extra rows above and below keep fast scrolling from showing blanks. The container is a
// focusable scroll region named by `label`, so the keyboard scrolls it (arrows, Page Up and Down, Home and End), and
// each drawn row says its place ("3 of 5000") with aria-posinset and aria-setsize, so a screen reader still knows
// the real length. Use InfiniteScroll instead when rows differ in height or the list is short (under a few hundred).
function VirtualizedList<T>({
  items,
  rowHeight,
  height,
  renderItem,
  getKey,
  overscan = 4,
  label,
  className,
  ...props
}: Omit<React.ComponentProps<'div'>, 'children'> & {
  items: readonly T[];
  rowHeight: number;
  height: number;
  renderItem: (item: T, index: number) => React.ReactNode;
  getKey: (item: T, index: number) => string | number;
  overscan?: number | undefined;
  /** The name of the list, for screen readers. */
  label: string;
}) {
  const [top, setTop] = React.useState(0);
  const first = Math.max(0, Math.floor(top / rowHeight) - overscan);
  const last = Math.min(items.length, Math.ceil((top + height) / rowHeight) + overscan);
  const rows = [];
  for (const [offset, item] of items.slice(first, last).entries()) {
    const index = first + offset;
    rows.push(
      <div
        key={getKey(item, index)}
        role="listitem"
        aria-posinset={index + 1}
        aria-setsize={items.length}
        style={{
          position: 'absolute',
          top: index * rowHeight,
          height: rowHeight,
          left: 0,
          right: 0,
        }}
      >
        {renderItem(item, index)}
      </div>,
    );
  }
  return (
    <div
      data-slot="virtualized-list"
      role="list"
      aria-label={label}
      // eslint-disable-next-line jsx-a11y-x/no-noninteractive-tabindex -- a scrollable region must be focusable so the keyboard can scroll it
      tabIndex={0}
      onScroll={(event) => setTop(event.currentTarget.scrollTop)}
      style={{ height }}
      className={cn(
        'overflow-y-auto rounded-md border outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50',
        className,
      )}
      {...props}
    >
      <div style={{ height: items.length * rowHeight, position: 'relative' }}>{rows}</div>
    </div>
  );
}

export { VirtualizedList };
