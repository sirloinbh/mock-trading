// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/toasts/
import { errorText } from '../../lib/use-notice';
import { omitUndefined } from '../../lib/utils';
import { toast } from '../ui/sonner';

// Message patterns for saves, deletes and long jobs (Atlas: toast, undo, progress-toast). They wrap the shared toaster,
// so mount `Toaster` once in the app (`ui/sonner`). A toast confirms what already happened and never blocks; use
// `AlertBanner` for something that must stay on screen, and a dialog for a decision.

/** How long an undo toast stays, in milliseconds. Long enough to read the message and reach the button. */
const UNDO_MS = 6000;

/** Confirms a save or other quick success. Returns the toast id. */
function toastSaved(message: string) {
  return toast.success(message);
}

// Takes the message of a toast that should not be hidden by a later one with the same text.
let counter = 0;
const nextId = (prefix: string) => `${prefix}-${++counter}`;

/**
 * Confirms a delete (or any change that can be reverted) and offers "Undo" for a few seconds. Make the change on the
 * server first, then call this; `onUndo` restores it (docs/trash-recipe.md). `onExpire` runs when the toast goes away
 * without an undo. It is for local cleanup only: it does not run when the page closes or reloads (#364). Returns the
 * toast id.
 */
function toastWithUndo({
  message,
  onUndo,
  onExpire,
  duration = UNDO_MS,
  label = 'Undo',
}: {
  message: string;
  onUndo: () => void;
  onExpire?: (() => void) | undefined;
  duration?: number | undefined;
  label?: string | undefined;
}) {
  let undone = false;
  return toast(message, {
    id: nextId('undo'),
    duration,
    action: {
      label,
      onClick: () => {
        undone = true;
        onUndo();
      },
    },
    // Fires when the toast is dismissed by the user or the timer; an undo press also dismisses it, so check the flag.
    onDismiss: () => {
      if (!undone) onExpire?.();
    },
    onAutoClose: () => {
      if (!undone) onExpire?.();
    },
  });
}

type ProgressToast = {
  /** Sets the progress, 0 to 100, shown as a percentage. */
  update: (percent: number) => void;
  /** Replaces the toast with a success message. */
  done: (message: string) => void;
  /** Replaces the toast with an error message. */
  fail: (message: string) => void;
};

/**
 * Shows a long job (an export, an import, a sync) as one toast that stays until you call `done` or `fail`. `update`
 * keeps the percentage current. The toast is announced as a status, and the percentage is plain text, so screen
 * readers hear it too.
 */
function toastProgress(message: string): ProgressToast {
  const id = nextId('progress');
  toast.loading(message, { id, duration: Infinity, description: '0%' });
  return {
    update: (percent) => {
      const clamped = Math.min(100, Math.max(0, Math.round(percent)));
      toast.loading(message, { id, duration: Infinity, description: `${clamped}%` });
    },
    done: (done) => toast.success(done, { id, duration: 4000, description: undefined }),
    fail: (error) => toast.error(error, { id, duration: 6000, description: undefined }),
  };
}

/** How long a failure toast stays, in milliseconds: longer than a success, so the reason can be read. */
const ERROR_MS = 6000;

/**
 * Tells that an action failed (#314). The reason comes from what was thrown (`errorText`: a `RequestError` carries the server's
 * message). With `title` ("Could not save the entry") the reason shows under it; without one the reason is the message. `onRetry`
 * adds "Try again". Pass `id` to replace an earlier toast, such as a loading one. Returns the toast id.
 */
function toastError(
  cause: unknown,
  {
    title,
    fallback,
    onRetry,
    retryLabel = 'Try again',
    id,
  }: {
    title?: string | undefined;
    /** The reason when the thrown value has none. */
    fallback?: string | undefined;
    onRetry?: (() => void) | undefined;
    retryLabel?: string | undefined;
    id?: string | number | undefined;
  } = {},
) {
  const reason = typeof cause === 'string' ? cause : errorText(cause, fallback);
  const description = title && title !== reason ? reason : undefined;
  return toast.error(
    title ?? reason,
    omitUndefined({
      id,
      duration: ERROR_MS,
      description,
      action: onRetry ? { label: retryLabel, onClick: onRetry } : undefined,
    }),
  );
}

/** A neutral message that is not a result of the person's action ("A new version is ready"). Returns the toast id. */
function toastInfo(message: string) {
  return toast.info(message);
}

export {
  ERROR_MS,
  type ProgressToast,
  toastError,
  toastInfo,
  toastProgress,
  toastSaved,
  toastWithUndo,
  UNDO_MS,
};
