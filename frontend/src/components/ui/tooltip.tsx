// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/ui/
import { Tooltip as TooltipPrimitive } from 'radix-ui';
import type * as React from 'react';

import { cn } from '../../lib/utils';
import { tooltipClass } from './overlay-styles';

// A short name or hint for a control, shown on pointer hover and keyboard focus, never on touch. So it is never the
// only place a fact lives: an icon button keeps its aria-label, and anything a phone user needs goes on the screen.
// The text is plain (no buttons or links; use a Popover for those). Radix links it to the control for screen readers
// and closes it with Escape. `Tooltip` brings its own provider, so it works anywhere with no setup (#335). `TooltipProvider` is optional:
// mount it once above several tooltips to share one delay and to skip the delay when moving from one tooltip to the next.

function TooltipProvider({ delayDuration = 400, ...props }: React.ComponentProps<typeof TooltipPrimitive.Provider>) {
  return <TooltipPrimitive.Provider data-slot="tooltip-provider" delayDuration={delayDuration} {...props} />;
}

// The usual case in one element: `<Tooltip content="Delete"><Button .../></Tooltip>`. The child must be one element
// that takes a ref and props (a Button does).
function Tooltip({
  content,
  children,
  side = 'top',
  className,
  ...props
}: Omit<React.ComponentProps<typeof TooltipPrimitive.Root>, 'children'> & {
  content: React.ReactNode;
  children: React.ReactElement;
  side?: React.ComponentProps<typeof TooltipPrimitive.Content>['side'] | undefined;
  className?: string | undefined;
}) {
  return (
    <TooltipPrimitive.Provider delayDuration={400}>
    <TooltipPrimitive.Root data-slot="tooltip" {...props}>
      <TooltipPrimitive.Trigger asChild>{children}</TooltipPrimitive.Trigger>
      <TooltipPrimitive.Portal>
        <TooltipPrimitive.Content
          data-slot="tooltip-content"
          side={side}
          sideOffset={6}
          className={cn(tooltipClass, className)}
        >
          {content}
        </TooltipPrimitive.Content>
      </TooltipPrimitive.Portal>
    </TooltipPrimitive.Root>
    </TooltipPrimitive.Provider>
  );
}

export { Tooltip, TooltipProvider };
