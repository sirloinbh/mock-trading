import { useEffect, useRef } from 'react';

/**
 * #31: focus that survives a reload which swaps the focused control for another one. Call `mark()` before the reload;
 * when `ready` changes afterwards, `target()` takes the focus, but only if the focus was lost (it sits on the page
 * body) so a control the user moved to is never taken away from them.
 */
export function useRefocus(ready: unknown, target: () => HTMLElement | null | undefined) {
  const pending = useRef(false);
  const latest = useRef(target);
  useEffect(() => {
    latest.current = target;
  });
  useEffect(() => {
    if (!ready || !pending.current) return;
    pending.current = false;
    if (document.activeElement && document.activeElement !== document.body) return;
    latest.current()?.focus();
  }, [ready]);
  return {
    mark: () => {
      pending.current = true;
    },
  };
}
