// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/command-palette/
import { useEffect } from 'react';

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target.isContentEditable ||
    ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) ||
    target.closest('[role="textbox"], [role="combobox"]') !== null
  );
}

/**
 * Opens the command palette with Ctrl+Shift+P or Cmd+Shift+P anywhere. Ctrl+K stays with the app's search (`useSearchShortcut`),
 * so the two never fight; pass `{ plainK: true }` in an app that has no search to use Ctrl+K / Cmd+K for the palette too.
 */
export function usePaletteShortcut(onOpen: () => void, options: { plainK?: boolean } = {}) {
  const { plainK = false } = options;
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.defaultPrevented || event.altKey || !(event.ctrlKey || event.metaKey)) return;
      const key = event.key.toLowerCase();
      if ((key === 'p' && event.shiftKey) || (plainK && key === 'k' && !event.shiftKey)) {
        event.preventDefault();
        onOpen();
      }
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [onOpen, plainK]);
}

/** Opens the shortcuts help with "?" when the focus is not in a field. */
export function useShortcutsKey(onOpen: () => void) {
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.key === '?' && !isTypingTarget(event.target)) {
        event.preventDefault();
        onOpen();
      }
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [onOpen]);
}
