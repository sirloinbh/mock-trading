// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/onboarding/
import { Popover as PopoverPrimitive } from 'radix-ui';
import type * as React from 'react';

import { Button } from '../ui/button';

// A one-time tip that points at a control (Atlas: coach-mark). Wrap the control in `CoachMark`; while `open` the tip
// shows beside it with a short title and text, an optional "2 of 4" step, and Next / Skip. It does not trap focus or
// dim the page, so the owner can still use the control; Escape and "Got it" close it. The app keeps a "seen" flag
// so a tip is shown once. A tour is several tips in turn: pass the current `step` and open one at a time.
function CoachMark({
  open,
  onOpenChange,
  title,
  description,
  step,
  onNext,
  nextLabel,
  side = 'bottom',
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  /** Position in a tour, such as `{ index: 1, total: 3 }`. */
  step?: { index: number; total: number } | undefined;
  /** Moves a tour on; without it the only button is "Got it". */
  onNext?: (() => void) | undefined;
  nextLabel?: string | undefined;
  side?: 'top' | 'bottom' | 'left' | 'right' | undefined;
  /** The control the tip points at. */
  children: React.ReactNode;
}) {
  return (
    <PopoverPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <PopoverPrimitive.Anchor asChild>
        <span data-slot="coach-mark-anchor" className="inline-flex h-fit w-fit">
          {children}
        </span>
      </PopoverPrimitive.Anchor>
      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Content
          role="dialog"
          aria-label={title}
          side={side}
          sideOffset={8}
          collisionPadding={8}
          onOpenAutoFocus={(event) => event.preventDefault()}
          className="z-[var(--z-popover)] flex w-72 max-w-[calc(100vw-1rem)] flex-col gap-2 rounded-lg border bg-popover p-4 text-popover-foreground shadow-md"
        >
          <p className="text-body-sm font-medium">{title}</p>
          <p className="text-body-sm text-muted-foreground">{description}</p>
          <div className="flex flex-wrap items-center gap-2">
            {step ? (
              <span className="me-auto text-caption text-muted-foreground">
                {step.index} of {step.total}
              </span>
            ) : null}
            {onNext ? (
              <>
                <Button variant="ghost" size="sm" onClick={() => onOpenChange(false)}>
                  Skip tour
                </Button>
                <Button size="sm" onClick={onNext}>
                  {nextLabel ?? 'Next'}
                </Button>
              </>
            ) : (
              <Button size="sm" onClick={() => onOpenChange(false)}>
                Got it
              </Button>
            )}
          </div>
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  );
}

export { CoachMark };
