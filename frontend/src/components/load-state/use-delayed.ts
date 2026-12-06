// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/load-state/
import { useEffect, useState } from 'react';

/** Waits shorter than this show nothing: a spinner that flashes for 100 ms looks like a glitch (UI Pattern Atlas, Delayed Spinner). */
export const SPINNER_DELAY_MS = 300;
/** Once a spinner shows, it stays at least this long, so it does not blink out right after it appeared. */
export const SPINNER_MIN_MS = 500;

/**
 * `visible` follows `active` with two timings: it turns on only after `active` has lasted `delayMs`, and once on it stays on for at least
 * `minMs`. A wait that ends sooner than `delayMs` never shows anything.
 */
export function useDelayed(
  active: boolean,
  {
    delayMs = SPINNER_DELAY_MS,
    minMs = SPINNER_MIN_MS,
  }: { delayMs?: number | undefined; minMs?: number | undefined } = {},
): boolean {
  const [shownAt, setShownAt] = useState<number | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (active) {
      if (visible) return;
      const timer = setTimeout(() => {
        setShownAt(Date.now());
        setVisible(true);
      }, delayMs);
      return () => clearTimeout(timer);
    }
    if (!visible) return;
    const left = Math.max(0, minMs - (Date.now() - (shownAt ?? 0)));
    const timer = setTimeout(() => {
      setVisible(false);
      setShownAt(null);
    }, left);
    return () => clearTimeout(timer);
  }, [active, visible, shownAt, delayMs, minMs]);

  return visible;
}
