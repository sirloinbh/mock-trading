// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/permission/
import { useCallback, useEffect, useState } from 'react';

type PermissionState = 'granted' | 'default' | 'denied' | 'unsupported';

function read(): PermissionState {
  if (typeof Notification === 'undefined') return 'unsupported';
  return Notification.permission;
}

// The browser's notification permission as React state. It re-reads when the tab gets focus again, so a change made
// in the browser's site settings shows up without a reload. `request` asks the browser; call it only from a click.
function useNotificationPermission() {
  const [state, setState] = useState<PermissionState>(read);
  const refresh = useCallback(() => setState(read()), []);
  useEffect(() => {
    window.addEventListener('focus', refresh);
    return () => window.removeEventListener('focus', refresh);
  }, [refresh]);
  const request = useCallback(async () => {
    if (typeof Notification === 'undefined') return 'unsupported' as const;
    const result = await Notification.requestPermission();
    setState(result);
    return result;
  }, []);
  return { state, refresh, request };
}

export { type PermissionState, useNotificationPermission };
