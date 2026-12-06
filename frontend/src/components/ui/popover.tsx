// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/ui/
import { Popover as PopoverPrimitive } from 'radix-ui';
import type * as React from 'react';

import { cn } from '../../lib/utils';
import { popupMotionClass } from './overlay-styles';

// A panel that opens from a button and holds content the person can use: a short form, a filter, a few options.
// It opens on click or Enter, keeps focus inside, closes with Escape and returns focus to the button. For a
// decision use a dialog; for a plain label use a Tooltip; for a list of actions use a DropdownMenu.

function Popover(props: React.ComponentProps<typeof PopoverPrimitive.Root>) {
  return <PopoverPrimitive.Root data-slot="popover" {...props} />;
}

function PopoverTrigger(props: React.ComponentProps<typeof PopoverPrimitive.Trigger>) {
  return <PopoverPrimitive.Trigger data-slot="popover-trigger" {...props} />;
}

function PopoverAnchor(props: React.ComponentProps<typeof PopoverPrimitive.Anchor>) {
  return <PopoverPrimitive.Anchor data-slot="popover-anchor" {...props} />;
}

function PopoverClose(props: React.ComponentProps<typeof PopoverPrimitive.Close>) {
  return <PopoverPrimitive.Close data-slot="popover-close" {...props} />;
}

function PopoverContent({
  className,
  align = 'center',
  sideOffset = 4,
  ...props
}: React.ComponentProps<typeof PopoverPrimitive.Content>) {
  return (
    <PopoverPrimitive.Portal>
      <PopoverPrimitive.Content
        data-slot="popover-content"
        align={align}
        sideOffset={sideOffset}
        className={cn(
          'w-72 max-w-[calc(100vw-2rem)] origin-(--radix-popover-content-transform-origin)',
          popupMotionClass,
          className,
        )}
        {...props}
      />
    </PopoverPrimitive.Portal>
  );
}

export { Popover, PopoverAnchor, PopoverClose, PopoverContent, PopoverTrigger };
