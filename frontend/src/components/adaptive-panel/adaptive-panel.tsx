// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/adaptive-panel/
import * as React from 'react';

import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from '../ui/drawer';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '../ui/sheet';

const WIDE = '(min-width: 768px)';

function subscribe(onChange: () => void) {
  const query = window.matchMedia(WIDE);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
}

/** True from md (768px) up. A phone gets false, so the panel is a bottom sheet there. */
function useIsWide() {
  return React.useSyncExternalStore(
    subscribe,
    () => window.matchMedia(WIDE).matches,
    () => false,
  );
}

// Details and edit forms that open over the page (Atlas: bottom-sheet, drawer, swipe-to-dismiss). Under 768px it is a
// bottom sheet that you drag down by its handle to close; from 768px it is a drawer that slides in from the right edge.
// The layout is chosen when the panel opens and stays until it closes: the two are different components, so a switch while
// it is open (a phone turned sideways) would throw away what was typed inside (#362).
// Both close with Escape or the close button, keep focus inside while open, and are named by `title`. Put the actions
// in `footer`. Control it with `open` and `onOpenChange`, or pass a `trigger` button. Use `ResponsiveModal` instead
// when the content needs the centered dialog on desktop (a confirmation, a short form); use the plain `Drawer` or
// `Sheet` when you do not want the switch.
function AdaptivePanel({
  title,
  description,
  children,
  footer,
  trigger,
  open,
  onOpenChange,
  className,
}: {
  title: string;
  description?: React.ReactNode | undefined;
  children?: React.ReactNode | undefined;
  footer?: React.ReactNode | undefined;
  trigger?: React.ReactElement | undefined;
  open?: boolean | undefined;
  onOpenChange?: ((open: boolean) => void) | undefined;
  className?: string | undefined;
}) {
  const isWide = useIsWide();
  const [ownOpen, setOwnOpen] = React.useState(false);
  const [wide, setWide] = React.useState(isWide);
  const isOpen = open ?? ownOpen;
  if (!isOpen && wide !== isWide) setWide(isWide);
  const root = {
    open: isOpen,
    onOpenChange: (next: boolean) => {
      setOwnOpen(next);
      onOpenChange?.(next);
    },
  };
  const noDescription = description ? {} : { 'aria-describedby': undefined };
  if (wide) {
    return (
      <Sheet {...root}>
        {trigger ? <SheetTrigger asChild>{trigger}</SheetTrigger> : null}
        <SheetContent side="right" className={className} {...noDescription}>
          <SheetHeader>
            <SheetTitle>{title}</SheetTitle>
            {description ? <SheetDescription>{description}</SheetDescription> : null}
          </SheetHeader>
          <div className="flex-1 overflow-y-auto px-4">{children}</div>
          {footer ? <SheetFooter>{footer}</SheetFooter> : null}
        </SheetContent>
      </Sheet>
    );
  }
  return (
    <Drawer {...root}>
      {trigger ? <DrawerTrigger asChild>{trigger}</DrawerTrigger> : null}
      <DrawerContent className={className} {...noDescription}>
        <DrawerHeader>
          <DrawerTitle>{title}</DrawerTitle>
          {description ? <DrawerDescription>{description}</DrawerDescription> : null}
        </DrawerHeader>
        <div className="flex-1 overflow-y-auto px-4">{children}</div>
        {footer ? <DrawerFooter>{footer}</DrawerFooter> : null}
      </DrawerContent>
    </Drawer>
  );
}

export { AdaptivePanel };
