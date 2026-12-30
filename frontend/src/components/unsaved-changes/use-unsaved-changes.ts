// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/unsaved-changes/
import { type RefObject, useCallback, useEffect, useRef, useState } from 'react';

type LeaveAction = () => void;

// The extra history entry that `navigate` puts on top of a changed form, so that Back stays on the page and can ask.
const MARK = 'unsavedGuard';
const REMOVAL_TIMEOUT = 1000;
const markEntry = (on: boolean) => ({ ...(window.history.state as object | null), [MARK]: on });

/**
 * True while the entry on top of the history is the extra one of `useUnsavedChanges`. A form that goes to another page
 * after its save replaces that entry, so Back does not stop at the form twice:
 * `navigate('/', { replace: onUnsavedEntry() })`.
 */
export const onUnsavedEntry = () =>
  (window.history.state as Record<string, unknown> | null)?.[MARK] === true;

/** The address of an in-app link that this click opens in this tab on another page, or undefined. */
function linkTarget(event: MouseEvent): { link: HTMLAnchorElement; to: string } | undefined {
  if (event.defaultPrevented || event.button !== 0) return undefined;
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return undefined;
  const link = event.target instanceof Element ? event.target.closest('a[href]') : null;
  if (!(link instanceof HTMLAnchorElement)) return undefined;
  if ((link.target && link.target !== '_self') || link.hasAttribute('download')) return undefined;
  if (link.origin !== window.location.origin) return undefined;
  // The skip link and other links inside this page leave nothing behind. The search part counts: `/?edit=7` is another form.
  if (link.pathname + link.search === window.location.pathname + window.location.search)
    return undefined;
  return { link, to: link.pathname + link.search + link.hash };
}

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
 * `UnsavedChangesDialog`. With `navigate` (`useNavigate()` of the router) it also asks when a link inside the app is clicked and when Back is
 * pressed (#460). Without it the app has to do that itself: call `guard(() => navigate('/'))`, or from a router's blocker call `guard` with the
 * blocked navigation. A navigation made by code always needs `guard`. Use one hook with `navigate` per page: each adds a history entry. With `onSave`, the dialog also offers Save: the action runs after the save resolves and the dialog stays open when it rejects.
 */
export function useUnsavedChanges({
  dirty,
  navigate,
  onSave,
}: {
  dirty: boolean;
  /** Opens a path inside the app. Passing it turns on the question for in-app links and the Back button. */
  navigate?: ((to: string) => unknown) | undefined;
  onSave?: (() => void | Promise<unknown>) | undefined;
}): { guard: (leave: LeaveAction) => void; dialogProps: UnsavedChangesDialogProps } {
  const [pending, setPending] = useState<LeaveAction | null>(null);
  const [saving, setSaving] = useState(false);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  // Raised to put the extra entry back when an action left the changed form on the screen.
  const [round, setRound] = useState(0);
  const catches = navigate !== undefined;
  const navigateRef = useRef(navigate);
  useEffect(() => {
    navigateRef.current = navigate;
  });
  // Whether the extra entry is on top, its address, and whether it is being taken off: the browser does that a moment
  // after `history.back()` returns.
  const entry = useRef(false);
  const entryUrl = useRef('');
  const removing = useRef(false);
  const afterRemoval = useRef<LeaveAction[]>([]);
  const byBack = useRef(false);

  const pushEntry = useCallback(() => {
    window.history.pushState(markEntry(true), '');
    entry.current = true;
    entryUrl.current = window.location.href;
  }, []);

  /** Takes the extra entry off, then runs `after`. Pushing or navigating before the browser is done would mix the two up. */
  const removeEntry = useCallback((after?: LeaveAction) => {
    const top = entry.current && onUnsavedEntry();
    entry.current = false;
    if (!top && !removing.current) {
      after?.();
      return;
    }
    if (after) afterRemoval.current.push(after);
    if (removing.current) return;
    removing.current = true;
    const done = () => {
      window.removeEventListener('popstate', done);
      clearTimeout(timer);
      removing.current = false;
      for (const action of afterRemoval.current.splice(0)) action();
    };
    // A navigation of the app in between can cancel the step back, and then no event comes.
    const timer = setTimeout(done, REMOVAL_TIMEOUT);
    window.addEventListener('popstate', done);
    window.history.back();
  }, []);

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const ask = useCallback((leave: LeaveAction, opener: Element | null = document.activeElement) => {
    returnFocusRef.current = opener instanceof HTMLElement ? opener : null;
    setPending(() => leave);
  }, []);

  const guard = useCallback(
    (leave: LeaveAction) => {
      if (dirty) ask(leave);
      else removeEntry(leave);
    },
    [dirty, ask, removeEntry],
  );

  useEffect(() => {
    if (!dirty || !catches) return;
    let live = true;
    // At once, or when the entry of a moment ago is off (the form was clean for an instant).
    removeEntry(() => {
      if (!live) return;
      // An extra entry that an earlier navigation left behind is an ordinary one now; else the next Back would not ask.
      if (onUnsavedEntry()) window.history.replaceState(markEntry(false), '');
      pushEntry();
    });
    const onPop = () => {
      if (!entry.current) return;
      const url = window.location.href;
      // Still on the extra entry (Back took off a hash link that the router had put on top).
      if (onUnsavedEntry()) {
        entryUrl.current = url;
        return;
      }
      // A hash link adds an entry of its own and is reported like Back: that entry becomes the extra one.
      if (url !== entryUrl.current && url.split('#')[0] === entryUrl.current.split('#')[0]) {
        window.history.replaceState(markEntry(true), '');
        entryUrl.current = url;
        return;
      }
      entry.current = false;
      byBack.current = true;
      ask(() => window.history.back());
    };
    const onClick = (event: MouseEvent) => {
      const target = linkTarget(event);
      if (!target) return;
      event.preventDefault();
      event.stopPropagation();
      ask(() => void navigateRef.current?.(target.to), target.link);
    };
    window.addEventListener('popstate', onPop);
    // Capture: before the router's own click handler.
    document.addEventListener('click', onClick, true);
    return () => {
      live = false;
      window.removeEventListener('popstate', onPop);
      document.removeEventListener('click', onClick, true);
      // Saved: take the entry off, so Back needs one press. After a navigation it is no longer on top and stays.
      removeEntry();
    };
  }, [dirty, catches, round, ask, pushEntry, removeEntry]);

  const finish = () => {
    const leave = pending;
    setPending(null);
    if (!leave) return;
    if (byBack.current) {
      // Back already took the extra entry off; one more step goes to the page before.
      byBack.current = false;
      leave();
      return;
    }
    const from = window.location.href;
    removeEntry(() => {
      leave();
      if (catches && window.location.href === from) setRound((value) => value + 1);
    });
  };

  const keepEditing = () => {
    if (saving) return;
    if (byBack.current) {
      byBack.current = false;
      if (dirty) pushEntry();
    }
    setPending(null);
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
      onKeepEditing: keepEditing,
      onDiscard: () => !saving && finish(),
      onSave: save,
      saving,
      returnFocusRef,
    },
  };
}

export type { UnsavedChangesDialogProps };
