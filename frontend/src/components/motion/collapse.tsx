// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/motion/
import type * as React from 'react';

import { cn } from '../../lib/utils';

// Expand and collapse with a height transition and no measuring: the grid row goes from 0fr to 1fr, so the content keeps its own
// height. A closed block is `inert` (not focusable, not read) and `aria-hidden`. The trigger belongs to the caller: give it
// `aria-expanded={open}` and `aria-controls` pointing at this block's `id`. Under prefers-reduced-motion the change is instant.
function Collapse({
  open,
  className,
  contentClassName,
  children,
  ...props
}: Omit<React.ComponentProps<'div'>, 'children'> & {
  open: boolean;
  contentClassName?: string | undefined;
  children: React.ReactNode;
}) {
  return (
    <div
      data-slot="collapse"
      data-state={open ? 'open' : 'closed'}
      inert={!open}
      aria-hidden={!open}
      className={cn(
        'grid transition-[grid-template-rows,opacity] duration-[var(--duration-normal)] ease-[var(--ease-in-out)] motion-reduce:transition-none',
        open ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0',
        className,
      )}
      {...props}
    >
      <div data-slot="collapse-content" className={cn('min-h-0 overflow-hidden', contentClassName)}>
        {children}
      </div>
    </div>
  );
}

export { Collapse };
