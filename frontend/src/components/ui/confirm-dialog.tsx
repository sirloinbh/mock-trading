// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/ui/
import * as React from 'react';

import { Button } from './button';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from './dialog';
import { Spinner } from './spinner';

// Asks before a destructive action such as delete (#311), instead of the browser's confirm().
// Either pass `trigger` (the button that opens it) or control it with `open` and `onOpenChange`.
// Without a trigger Radix has nowhere to return focus when the dialog closes, so keyboard users land on
// <body>: pass `returnFocusRef` with the element to go back to (#356).
// While `onConfirm` runs the buttons are disabled; the dialog closes when it resolves and stays open when it
// rejects, so the screen can show the error (for example with useNotice); a rejection is also logged with
// console.error so it leaves a trace. The buttons use aria-disabled, not disabled, so focus stays on them.

type ConfirmDialogProps = {
  title: string;
  description?: React.ReactNode | undefined;
  confirmLabel?: string | undefined;
  cancelLabel?: string | undefined;
  /** Announced with the spinner while `onConfirm` runs. */
  workingLabel?: string | undefined;
  /** Destructive actions (the default) get the destructive button style. */
  destructive?: boolean | undefined;
  onConfirm: () => void | Promise<unknown>;
  trigger?: React.ReactElement | undefined;
  open?: boolean | undefined;
  onOpenChange?: ((open: boolean) => void) | undefined;
  /** Where focus goes after closing. Takes precedence over `trigger`; ignored while the ref is empty. */
  returnFocusRef?: React.RefObject<HTMLElement | null> | undefined;
};

function ConfirmDialog({
  title,
  description,
  confirmLabel = 'Delete',
  cancelLabel = 'Cancel',
  workingLabel = 'Working',
  destructive = true,
  onConfirm,
  trigger,
  open: openProp,
  onOpenChange,
  returnFocusRef,
}: ConfirmDialogProps) {
  const [openState, setOpenState] = React.useState(false);
  const [pending, setPending] = React.useState(false);
  const open = openProp ?? openState;
  const setOpen = (next: boolean) => {
    if (openProp === undefined) setOpenState(next);
    onOpenChange?.(next);
  };

  const confirm = () => {
    if (pending) return;
    const result = onConfirm();
    if (!(result instanceof Promise)) {
      setOpen(false);
      return;
    }
    setPending(true);
    result.then(
      () => {
        setPending(false);
        setOpen(false);
      },
      (error: unknown) => {
        console.error('ConfirmDialog: onConfirm failed', error);
        setPending(false);
      },
    );
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !pending && setOpen(next)}>
      {trigger ? <DialogTrigger asChild>{trigger}</DialogTrigger> : null}
      <DialogContent
        showCloseButton={false}
        onCloseAutoFocus={(event) => {
          const target = returnFocusRef?.current;
          if (!target) return;
          event.preventDefault();
          target.focus();
        }}
      >
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description ? <DialogDescription>{description}</DialogDescription> : null}
        </DialogHeader>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline" aria-disabled={pending || undefined}>
              {cancelLabel}
            </Button>
          </DialogClose>
          <Button variant={destructive ? 'destructive' : 'default'} aria-disabled={pending || undefined} aria-busy={pending || undefined} onClick={confirm}>
            {pending ? <Spinner size="sm" label={workingLabel} /> : null}
            {/* The label has its own element: page translation replaces bare text and React cannot insert before it (#339). */}
            <span>{confirmLabel}</span>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export { ConfirmDialog };
export type { ConfirmDialogProps };
