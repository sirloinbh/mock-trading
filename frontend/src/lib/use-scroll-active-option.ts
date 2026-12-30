// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/lib/
import { useEffect, useRef } from 'react';

/**
 * Keeps the highlighted option of a list-box in view while the arrow keys move it (#372). The field keeps focus
 * (`aria-activedescendant`), so the browser does not scroll by itself. Call the returned function in the key handler: only a
 * move by key scrolls, so a list does not slide away under the pointer.
 */
export function useScrollActiveOption(optionId: string | undefined): () => void {
  const byKey = useRef(false);
  useEffect(() => {
    if (!byKey.current) return;
    byKey.current = false;
    // Optional: jsdom has no scrollIntoView.
    if (optionId) document.getElementById(optionId)?.scrollIntoView?.({ block: 'nearest' });
  });
  return () => {
    byKey.current = true;
  };
}
