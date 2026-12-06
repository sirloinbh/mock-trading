// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/search-filter/
import type * as React from 'react';

import { CloseIcon } from '../../lib/icons';
import { cn } from '../../lib/utils';

// One applied filter, shown as "Category: Food" with a remove button (Atlas: filter-chip). The button is named
// "Remove filter Category: Food" and its press area is 44px. Use ToggleChips to choose filters and FilterChip to show
// the ones that are on.
function FilterChip({
  label,
  value,
  onRemove,
  className,
  ...props
}: Omit<React.ComponentProps<'span'>, 'children'> & {
  label: string;
  value: string;
  onRemove: () => void;
}) {
  const text = `${label}: ${value}`;
  return (
    <span
      data-slot="filter-chip"
      className={cn(
        'inline-flex items-center rounded-full border bg-secondary text-body-sm text-secondary-foreground',
        className,
      )}
      {...props}
    >
      <span className="py-1 pl-3">{text}</span>
      <button
        type="button"
        aria-label={`Remove filter ${text}`}
        onClick={onRemove}
        className="relative mx-1 inline-flex size-6 cursor-pointer items-center justify-center rounded-full outline-none after:absolute after:-inset-2.5 hover:bg-accent hover:text-accent-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        <CloseIcon aria-hidden className="size-3" />
      </button>
    </span>
  );
}

export { FilterChip };
