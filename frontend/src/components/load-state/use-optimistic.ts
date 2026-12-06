// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/load-state/
import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Optimistic UI (UI Pattern Atlas): show the result of an action at once, send it in the background, and go back to what the server last said
 * when it fails.
 *
 * `value` is what the server says. `run(next, save)` shows `next` immediately and awaits `save()`. It resolves `true` when the save worked.
 * When it fails the screen goes back to `value` and it resolves `false`, so the caller can show a toast with a retry. Only the newest
 * `run` can roll back: an older failure arriving late does not undo a newer change. A new `value` from the server replaces the shown one.
 */
export function useOptimistic<T>(value: T): {
  /** What to render: the optimistic value while a change is pending or just saved, otherwise the server's. */
  value: T;
  /** True while a change is being saved. */
  pending: boolean;
  run: (next: T, save: () => Promise<unknown>) => Promise<boolean>;
} {
  const [override, setOverride] = useState<{ value: T } | null>(null);
  const [pending, setPending] = useState(0);
  const latest = useRef(0);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  // The server answered with a value: it is the truth again.
  useEffect(() => setOverride(null), [value]);

  const run = useCallback(async (next: T, save: () => Promise<unknown>) => {
    const mine = ++latest.current;
    setOverride({ value: next });
    setPending((n) => n + 1);
    try {
      await save();
      return true;
    } catch {
      if (mounted.current && latest.current === mine) setOverride(null);
      return false;
    } finally {
      if (mounted.current) setPending((n) => n - 1);
    }
  }, []);

  return { value: override ? override.value : value, pending: pending > 0, run };
}
