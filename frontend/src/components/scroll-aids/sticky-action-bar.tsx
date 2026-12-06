// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/scroll-aids/
import type * as React from 'react';

import { cn } from '../../lib/utils';

// The primary actions of a long form (Atlas: sticky-action-bar), kept at the bottom of the screen while the form
// scrolls: Save, Cancel. Put it as the last child of the scrolling form or page. It sticks to the bottom edge of its
// scroll area, sits above the content, and adds the bottom safe-area inset so the home indicator never covers a button.
// It is a named group (`label`), so screen readers can jump to it. Keep to 1 primary and at most 2 other actions; on a
// phone they share the width. Under the app shell's bottom tab bar, pass `className="bottom-14"` (the bar's height).
function StickyActionBar({
  label = 'Actions',
  className,
  children,
  ...props
}: React.ComponentProps<'div'> & { label?: string }) {
  return (
    <div
      role="group"
      aria-label={label}
      data-slot="sticky-action-bar"
      className={cn(
        'sticky bottom-0 z-[var(--z-sticky)] -mx-[var(--page-x)] flex flex-col-reverse gap-2 border-t bg-background px-[var(--page-x)] pt-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] sm:flex-row sm:justify-end',
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export { StickyActionBar };
