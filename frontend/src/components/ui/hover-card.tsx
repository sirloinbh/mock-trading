// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/ui/
import { HoverCard as HoverCardPrimitive } from 'radix-ui';
import type * as React from 'react';

import { cn } from '../../lib/utils';
import { popupMotionClass } from './overlay-styles';

// A preview that opens when the pointer rests on a link or name, for example a person or a record. Pointer only: it
// does not open on touch, so the same facts must be one tap away on the page. It opens on keyboard focus too, and
// holds no controls the person must reach. For content to use, open a Popover instead.

function HoverCard({ openDelay = 300, closeDelay = 150, ...props }: React.ComponentProps<typeof HoverCardPrimitive.Root>) {
  return <HoverCardPrimitive.Root data-slot="hover-card" openDelay={openDelay} closeDelay={closeDelay} {...props} />;
}

function HoverCardTrigger(props: React.ComponentProps<typeof HoverCardPrimitive.Trigger>) {
  return <HoverCardPrimitive.Trigger data-slot="hover-card-trigger" {...props} />;
}

function HoverCardContent({
  className,
  align = 'center',
  sideOffset = 6,
  ...props
}: React.ComponentProps<typeof HoverCardPrimitive.Content>) {
  return (
    <HoverCardPrimitive.Portal>
      <HoverCardPrimitive.Content
        data-slot="hover-card-content"
        align={align}
        sideOffset={sideOffset}
        className={cn('w-72 max-w-[calc(100vw-2rem)] origin-(--radix-hover-card-content-transform-origin)', popupMotionClass, className)}
        {...props}
      />
    </HoverCardPrimitive.Portal>
  );
}

export { HoverCard, HoverCardContent, HoverCardTrigger };
