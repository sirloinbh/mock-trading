// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/scroll-aids/
import type * as React from 'react';
import { useCallback, useEffect, useRef, useState } from 'react';

import { cn } from '../../lib/utils';
import { type Edges, hiddenEdges } from './scroll-edges';

// A scroll area that shows a soft shadow on the edge where more content is hidden (Atlas: scroll-shadows), so people
// know it scrolls. Use it for a list, a table or a row of tabs with a fixed height or width. The area takes keyboard
// focus (arrow keys and Page keys scroll it) and is a named region (`label`). The shadows are decoration: they are
// hidden from screen readers, never take clicks and fade without motion when the user asks for less motion.
function ScrollShadows({
  label,
  direction = 'vertical',
  className,
  children,
  ...props
}: React.ComponentProps<'div'> & { label: string; direction?: 'vertical' | 'horizontal' }) {
  const area = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState<Edges>({ start: false, end: false });
  const horizontal = direction === 'horizontal';

  const measure = useCallback(() => {
    const el = area.current;
    if (!el) return;
    const next = horizontal
      ? hiddenEdges(el.scrollLeft, el.clientWidth, el.scrollWidth)
      : hiddenEdges(el.scrollTop, el.clientHeight, el.scrollHeight);
    setEdges((previous) =>
      previous.start === next.start && previous.end === next.end ? previous : next,
    );
  }, [horizontal]);

  useEffect(() => {
    measure();
    const el = area.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    for (const child of Array.from(el.children)) observer.observe(child);
    return () => observer.disconnect();
  }, [measure, children]);

  const shadow =
    'pointer-events-none absolute z-[1] from-foreground/15 to-transparent transition-opacity motion-reduce:transition-none';
  return (
    <div data-slot="scroll-shadows" className={cn('relative min-h-0 min-w-0', className)}>
      <div
        ref={area}
        role="region"
        aria-label={label}
        // A scrollable area must be reachable by keyboard (axe: scrollable-region-focusable).
        // eslint-disable-next-line jsx-a11y-x/no-noninteractive-tabindex
        tabIndex={0}
        onScroll={measure}
        data-edge-start={edges.start || undefined}
        data-edge-end={edges.end || undefined}
        className={cn(
          'h-full w-full rounded-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50',
          horizontal ? 'overflow-x-auto' : 'overflow-y-auto',
        )}
        {...props}
      >
        {children}
      </div>
      <div
        aria-hidden
        data-slot="scroll-shadow-start"
        className={cn(
          shadow,
          horizontal
            ? 'inset-y-0 left-0 w-4 bg-gradient-to-r'
            : 'inset-x-0 top-0 h-4 bg-gradient-to-b',
          edges.start ? 'opacity-100' : 'opacity-0',
        )}
      />
      <div
        aria-hidden
        data-slot="scroll-shadow-end"
        className={cn(
          shadow,
          horizontal
            ? 'inset-y-0 right-0 w-4 bg-gradient-to-l'
            : 'inset-x-0 bottom-0 h-4 bg-gradient-to-t',
          edges.end ? 'opacity-100' : 'opacity-0',
        )}
      />
    </div>
  );
}

export { ScrollShadows };
