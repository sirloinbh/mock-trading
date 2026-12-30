// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/multi-select/
import { type RefObject, useEffect, useRef } from 'react';

/**
 * Keeps keyboard focus when a chip's own button removes the chip (#367). Pass `list` to the chip list and call `removing(index)`
 * before the change: focus then goes to the chip that took its place, the last chip, or the field when none is left.
 */
export function useChipFocus(value: readonly string[], field: RefObject<HTMLElement | null>) {
  const list = useRef<HTMLUListElement>(null);
  const removed = useRef(-1);

  useEffect(() => {
    const at = removed.current;
    removed.current = -1;
    // Only when the focused button is gone: focus that moved on by itself stays where it is.
    if (at < 0 || document.activeElement !== document.body) return;
    const buttons = list.current?.querySelectorAll('button');
    (buttons?.[Math.min(at, buttons.length - 1)] ?? field.current)?.focus();
  }, [value, field]);

  return {
    list,
    removing: (index: number) => {
      removed.current = index;
    },
  };
}
