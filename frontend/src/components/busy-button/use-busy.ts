// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/busy-button/
import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * One request at a time, with keyboard focus kept (#10, #182).
 *
 * `run(task)` starts the task unless one is already running (then it returns `undefined` at once, so a double click
 * or a second Enter does nothing). `busy` is true while it runs. It remembers the focused element when the task starts
 * and, once the task has ended and React has committed the result, gives focus back to that element if focus fell to
 * the page and the element is still on the page.
 *
 * The focus is restored in an effect, not in `run`: a control written as `disabled={busy}` is still disabled when the
 * task ends, and `focus()` on a disabled control does nothing. The effect runs after the commit that enables it again.
 */
export function useBusy() {
  const [busy, setBusy] = useState(false);
  // Counts finished tasks, so the effect also runs when `busy` never rendered as true (a task that ends at once).
  const [settled, setSettled] = useState(0);
  const running = useRef(false);
  const restoreTo = useRef<HTMLElement | null>(null);

  const run = useCallback(async <T>(task: () => Promise<T> | T): Promise<T | undefined> => {
    if (running.current) return undefined;
    running.current = true;
    setBusy(true);
    const origin = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    try {
      return await task();
    } finally {
      running.current = false;
      restoreTo.current = origin;
      setBusy(false);
      setSettled((count) => count + 1);
    }
  }, []);

  useEffect(() => {
    const origin = restoreTo.current;
    restoreTo.current = null;
    const lost = !document.activeElement || document.activeElement === document.body;
    if (origin && lost && origin.isConnected) origin.focus();
  }, [settled]);

  return { busy, run };
}
