// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/search-assist/
import type * as React from 'react';

import { CloseIcon, TimeIcon } from '../../lib/icons';
import { cn } from '../../lib/utils';
import { Button } from '../ui/button';
import { moveFocus } from './roving-list';

// What the owner searched for before (Atlas: recent-searches). Show it when the search field is empty. A row runs the
// search again (`onSelect`); its remove button is named "Remove <search>"; "Clear all" empties the list. Nothing is
// drawn for an empty list. Pair it with `useRecentSearches`, which keeps the list on this device.
function RecentSearches({
  items,
  onSelect,
  onRemove,
  onClear,
  label = 'Recent searches',
  className,
  ...props
}: Omit<React.ComponentProps<'section'>, 'children' | 'onSelect'> & {
  items: string[];
  onSelect: (item: string) => void;
  onRemove?: ((item: string) => void) | undefined;
  onClear?: (() => void) | undefined;
  label?: string | undefined;
}) {
  if (items.length === 0) return null;
  return (
    // eslint-disable-next-line jsx-a11y-x/no-noninteractive-element-interactions -- arrow keys bubble up from the native buttons inside; each button is focusable and clickable
    <section
      data-slot="recent-searches"
      aria-label={label}
      className={cn('grid gap-1', className)}
      onKeyDown={(event) => moveFocus(event, 'button')}
      {...props}
    >
      <div className="flex items-center justify-between px-3">
        <h3 className="text-caption font-medium text-muted-foreground">{label}</h3>
        {onClear ? (
          <Button type="button" variant="ghost" size="sm" onClick={onClear}>
            Clear all
          </Button>
        ) : null}
      </div>
      <ul className="grid">
        {items.map((item) => (
          <li key={item} className="flex items-center">
            <button
              type="button"
              onClick={() => onSelect(item)}
              className="flex min-h-10 min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-md px-3 text-left text-body-sm outline-none hover:bg-accent hover:text-accent-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 pointer-coarse:min-h-12"
            >
              <TimeIcon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
              <span className="truncate">{item}</span>
            </button>
            {onRemove ? (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={`Remove ${item}`}
                onClick={() => onRemove(item)}
              >
                <CloseIcon aria-hidden />
              </Button>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  );
}

export { RecentSearches };
