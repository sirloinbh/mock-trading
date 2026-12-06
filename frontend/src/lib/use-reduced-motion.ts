// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/lib/
import * as React from 'react';

const QUERY = '(prefers-reduced-motion: reduce)';

function subscribe(onChange: () => void): () => void {
  const query = window.matchMedia(QUERY);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
}

// True while the person has asked their device for less motion (UI Pattern Atlas: reduced-motion). Use it in a component
// whose motion cannot be switched off with CSS alone, for example one that mounts pieces or runs a timer. A component
// that only transitions styles needs no hook: the `--duration-*` tokens are 0 under this setting and `motion-reduce:`
// variants remove animations. It follows the setting while the page is open, and is false on the server.
export function useReducedMotion(): boolean {
  return React.useSyncExternalStore(
    subscribe,
    () => window.matchMedia(QUERY).matches,
    () => false,
  );
}
