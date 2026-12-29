// Managed file. Edit it in sirloinbh/project-standards templates/query/frontend/src/level/
// Keyboard focus after an item leaves a list (project-standards #1796): its button goes with it, and focus would fall back to
// the start of the page.
import { useEffect, useRef } from 'react';

/**
 * `ids` are the items on the screen. Call the returned function when a removal starts, with the item and the id of the element
 * to focus once the item is gone. Focus that is somewhere else by then is left alone.
 */
export function useFocusAfterRemoval(ids: readonly number[]) {
  const waiting = useRef<{ id: number; focusId: string } | null>(null);
  useEffect(() => {
    const removal = waiting.current;
    if (!removal || ids.includes(removal.id)) return;
    waiting.current = null;
    if (document.activeElement === null || document.activeElement === document.body) document.getElementById(removal.focusId)?.focus();
  });
  return (id: number, focusId: string) => {
    waiting.current = { id, focusId };
  };
}
