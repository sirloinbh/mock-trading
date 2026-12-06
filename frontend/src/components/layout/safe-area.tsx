// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/layout/
import type * as React from 'react';

import { cn } from '../../lib/utils';

type Edge = 'top' | 'right' | 'bottom' | 'left';

// Written out in full, so Tailwind finds every class.
const PADDING: Record<Edge, string> = {
  top: 'pt-[env(safe-area-inset-top)]',
  right: 'pr-[env(safe-area-inset-right)]',
  bottom: 'pb-[env(safe-area-inset-bottom)]',
  left: 'pl-[env(safe-area-inset-left)]',
};

// Keeps its content out of a notch, a rounded corner or the home indicator: it adds the device's safe-area inset as
// padding on the edges you name. It takes effect only when `viewport-fit=cover` is in `index.html` (docs/layout.md);
// without it every inset is 0 and nothing changes. Put it on a bar that sits against a screen edge.
function SafeArea({
  edges,
  className,
  ...props
}: React.ComponentProps<'div'> & { edges: readonly Edge[] }) {
  return <div data-slot="safe-area" className={cn(edges.map((edge) => PADDING[edge]), className)} {...props} />;
}

export { type Edge, SafeArea };
