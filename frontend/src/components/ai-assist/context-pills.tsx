// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/ai-assist/
import type * as React from 'react';

import { CloseIcon } from '../../lib/icons';
import { cn } from '../../lib/utils';

// What the assistant is looking at (Atlas: context-pills): the app, the page or the records it uses for the next
// answer. A pill with `onRemove` has a remove button named "Remove <label>"; the others are plain text. Removing a pill
// takes that context out of the next question only.
type ContextPill = { id: string | number; label: string; onRemove?: () => void };

function ContextPills({
  items,
  label = 'Context',
  className,
  ...props
}: Omit<React.ComponentProps<'ul'>, 'children'> & { items: ContextPill[]; label?: string }) {
  if (items.length === 0) return null;
  return (
    <ul
      data-slot="context-pills"
      aria-label={label}
      className={cn('flex flex-wrap gap-2', className)}
      {...props}
    >
      {items.map((item) => (
        <li
          key={item.id}
          className="inline-flex items-center rounded-full border bg-muted/40 text-caption"
        >
          <span className={cn('py-1 pl-3', item.onRemove ? 'pr-1' : 'pr-3')}>{item.label}</span>
          {item.onRemove ? (
            <button
              type="button"
              aria-label={`Remove ${item.label}`}
              onClick={item.onRemove}
              className="relative mr-1 inline-flex size-6 cursor-pointer items-center justify-center rounded-full outline-none after:absolute after:-inset-2.5 hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50"
            >
              <CloseIcon aria-hidden className="size-3" />
            </button>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

export { type ContextPill, ContextPills };
