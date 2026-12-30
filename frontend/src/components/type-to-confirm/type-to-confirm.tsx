// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/type-to-confirm/
import * as React from 'react';

import { Button } from '../ui/button';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '../ui/dialog';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Spinner } from '../ui/spinner';

// Type to Confirm (UI Pattern Atlas): for an action that is large and cannot be undone, such as deleting an account or every record, the
// person types the name of the thing first. The confirm button does nothing until the text matches `expected` exactly (case matters, spaces at
// either end do not), and Enter in the field confirms once it matches. Use `ConfirmDialog` for everything smaller, and prefer a trash with
// restore (and an undo) over this wherever the action can be undone.
// Either pass `trigger` or control it with `open` and `onOpenChange`. While `onConfirm` runs the buttons are busy; the dialog closes when it
// resolves and stays open when it rejects, so the screen can show the error. The typed text is cleared whenever the dialog closes.

type TypeToConfirmProps = {
  title: string;
  /** The text that has to be typed, for example the project name. */
  expected: string;
  confirmLabel?: string | undefined;
  cancelLabel?: string | undefined;
  onConfirm: () => void | Promise<unknown>;
  trigger?: React.ReactElement | undefined;
  open?: boolean | undefined;
  onOpenChange?: ((open: boolean) => void) | undefined;
  returnFocusRef?: React.RefObject<HTMLElement | null> | undefined;
};

function TypeToConfirm({
  title,
  expected,
  confirmLabel = 'Delete',
  cancelLabel = 'Cancel',
  onConfirm,
  trigger,
  open: openProp,
  onOpenChange,
  returnFocusRef,
}: TypeToConfirmProps) {
  const [openState, setOpenState] = React.useState(false);
  const [value, setValue] = React.useState('');
  const [pending, setPending] = React.useState(false);
  const inputId = React.useId();
  const open = openProp ?? openState;
  const matches = value.trim() === expected;

  const setOpen = (next: boolean) => {
    if (!next) setValue('');
    if (openProp === undefined) setOpenState(next);
    onOpenChange?.(next);
  };

  const confirm = () => {
    if (pending || !matches) return;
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
        console.error('TypeToConfirm: onConfirm failed', error);
        setPending(false);
      },
    );
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !pending && setOpen(next)}>
      {trigger ? <DialogTrigger asChild>{trigger}</DialogTrigger> : null}
      <DialogContent
        showCloseButton={false}
        aria-describedby={undefined}
        data-pattern="type-to-confirm"
        onCloseAutoFocus={(event) => {
          const target = returnFocusRef?.current;
          if (!target) return;
          event.preventDefault();
          target.focus();
        }}
      >
        <form
          className="grid gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            confirm();
          }}
        >
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-2">
            <Label htmlFor={inputId}>
              Type <strong className="font-semibold">{expected}</strong> to confirm
            </Label>
            <Input
              id={inputId}
              value={value}
              onChange={(event) => setValue(event.target.value)}
              autoComplete="off"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
            />
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              aria-disabled={pending || undefined}
              onClick={() => !pending && setOpen(false)}
            >
              {cancelLabel}
            </Button>
            <Button
              type="submit"
              variant="destructive"
              aria-disabled={!matches || pending || undefined}
              aria-busy={pending || undefined}
            >
              {pending ? <Spinner size="sm" label="Working" /> : null}
              {/* The label has its own element: page translation replaces bare text and React cannot insert before it (#339). */}
              <span>{confirmLabel}</span>
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export { TypeToConfirm };
export type { TypeToConfirmProps };
