// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/lib/
import { useSyncExternalStore } from 'react';

// Whether the device has a connection, from the browser's `online` and `offline` events (#312). `navigator.onLine` false means
// surely offline; true only means a network is there, so a request can still fail and is handled as a server problem.

function subscribe(onChange: () => void) {
  window.addEventListener('online', onChange);
  window.addEventListener('offline', onChange);
  return () => {
    window.removeEventListener('online', onChange);
    window.removeEventListener('offline', onChange);
  };
}

/** The connection now; true where the browser cannot tell (server rendering, tests without `navigator`). */
export function isOnline(): boolean {
  return typeof navigator === 'undefined' || navigator.onLine !== false;
}

/** Re-renders when the connection comes or goes. */
export function useOnline(): boolean {
  return useSyncExternalStore(subscribe, isOnline, () => true);
}
