// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/toasts/
import { useCallback, useEffect, useRef } from 'react';

import { newIdempotencyKey } from '../../lib/retry-keys';
import { useBusy } from '../busy-button/use-busy';
import { toast } from '../ui/sonner';
import { toastError } from './toasts';

/** A task that takes longer than this shows its `pending` toast; a quicker one shows only the result. */
export const PENDING_TOAST_DELAY_MS = 1000;

export type ActionMessages<T> = {
  /** Shown when the task works, in the past tense: "Entry saved". A function gets the task's result. */
  success?: string | ((result: T) => string) | undefined;
  /** The failure's summary: "Could not save the entry". The server's reason is shown under it. Default: the reason alone. */
  error?: string | undefined;
  /** Shown while a slow task runs: "Saving". The result replaces it. */
  pending?: string | undefined;
  /** Offer "Try again" on the failure toast. Default true. */
  retry?: boolean | undefined;
};

/**
 * Runs a button's action with its messages (#314): one run at a time like `useBusy` (focus kept), a success toast, a failure
 * toast with the reason and "Try again", and a loading toast when the task is slow. `run` resolves with the task's result, or
 * `undefined` when it failed (the toast already told the person) or when another run was still busy. Pass `busy` to a
 * `BusyButton`. Mount `<Toaster />` once at the app root.
 *
 * The task gets an idempotency key that stays the same when "Try again" runs it again (#365). Send it as the `Idempotency-Key`
 * header when the task creates something: after a timeout the first try may have been saved.
 */
export function useAction() {
  const { busy, run: runBusy } = useBusy();
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const run = useCallback(
    async <T>(
      task: (key: string) => Promise<T> | T,
      messages: ActionMessages<T> = {},
      key: string = newIdempotencyKey(),
    ): Promise<T | undefined> => {
      const outcome = await runBusy(async () => {
        let pendingId: string | number | undefined;
        const timer = messages.pending
          ? setTimeout(() => {
              pendingId = toast.loading(messages.pending);
            }, PENDING_TOAST_DELAY_MS)
          : undefined;
        try {
          const value = await task(key);
          const text =
            typeof messages.success === 'function' ? messages.success(value) : messages.success;
          if (text) toast.success(text, pendingId === undefined ? {} : { id: pendingId });
          else if (pendingId !== undefined) toast.dismiss(pendingId);
          return { ok: true as const, value };
        } catch (cause) {
          toastError(cause, {
            title: messages.error,
            id: pendingId,
            // A retry runs the same task with the same messages and key; nothing happens once the screen is gone.
            onRetry:
              messages.retry === false
                ? undefined
                : () => {
                    if (mounted.current) void run(task, messages, key);
                  },
          });
          return { ok: false as const };
        } finally {
          if (timer !== undefined) clearTimeout(timer);
        }
      });
      return outcome?.ok ? outcome.value : undefined;
    },
    [runBusy],
  );

  return { busy, run };
}
