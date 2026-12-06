// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/unsaved-changes/
import { type RefObject, useCallback, useEffect, useRef, useState } from 'react';

type LeaveAction = () => void;

type UnsavedChangesDialogProps = {
  open: boolean;
  onKeepEditing: () => void;
  onDiscard: () => void;
  /** Present when the hook got an `onSave`: the dialog then offers Save as well. */
  onSave?: (() => void) | undefined;
  saving: boolean;
  /** Where focus goes when the person keeps editing: the control that tried to leave. */
  returnFocusRef: RefObject<HTMLElement | null>;
};

/**
 * Leave guard (UI Pattern Atlas: Unsaved Changes Warning). While `dirty`, closing the tab or reloading shows the browser's own prompt, and
 * `guard(leave)` asks first instead of running `leave` (a navigation, closing a panel, switching a tab). Pass `dialogProps` to
 * `UnsavedChangesDialog`. It does not know any router: call `guard(() => navigate('/'))`, or from a router's blocker call `guard` with the
 * blocked navigation. With `onSave`, the dialog also offers Save: the action runs after the save resolves and the dialog stays open when it rejects.
 */
export function useUnsavedChanges({
  dirty,
  onSave,
}: {
  dirty: boolean;
  onSave?: (() => void | Promise<unknown>) | undefined;
}): { guard: (leave: LeaveAction) => void; dialogProps: UnsavedChangesDialogProps } {
  const [pending, setPending] = useState<LeaveAction | null>(null);
  const [saving, setSaving] = useState(false);
  const returnFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const guard = useCallback(
    (leave: LeaveAction) => {
      if (!dirty) {
        leave();
        return;
      }
      returnFocusRef.current =
        document.activeElement instanceof HTMLElement ? document.activeElement : null;
      setPending(() => leave);
    },
    [dirty],
  );

  const finish = () => {
    const leave = pending;
    setPending(null);
    leave?.();
  };

  const save = onSave
    ? () => {
        if (saving) return;
        const result = onSave();
        if (!(result instanceof Promise)) {
          finish();
          return;
        }
        setSaving(true);
        result.then(
          () => {
            setSaving(false);
            finish();
          },
          (error: unknown) => {
            console.error('useUnsavedChanges: onSave failed', error);
            setSaving(false);
          },
        );
      }
    : undefined;

  return {
    guard,
    dialogProps: {
      open: pending !== null,
      onKeepEditing: () => !saving && setPending(null),
      onDiscard: () => !saving && finish(),
      onSave: save,
      saving,
      returnFocusRef,
    },
  };
}

export type { UnsavedChangesDialogProps };
