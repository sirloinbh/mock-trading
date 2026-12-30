// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/offline-banner/
import { useEffect, useState } from 'react';

import { OfflineIcon } from '../../lib/icons';
import { useOnline } from '../../lib/use-online';
import { cn } from '../../lib/utils';

// A thin banner under the top bar while the device has no connection (#321). The failure screens (#312) appear only after a request
// failed; this tells people before they press Save. After the connection returns it says "Back online" for a few seconds, then goes.
// `AppShell` renders it, so an app needs no code. It is a polite status (`role="status"`), never an alert, because it comes and goes.

const BACK_ONLINE_MS = 4000;

type Phase = 'online' | 'offline' | 'back';

function OfflineBanner({
  backOnlineMs = BACK_ONLINE_MS,
  className,
}: {
  backOnlineMs?: number;
  className?: string;
}) {
  const online = useOnline();
  const [phase, setPhase] = useState<Phase>(online ? 'online' : 'offline');
  const [seen, setSeen] = useState(online);
  // A change of connection moves the phase while rendering, so it also holds under StrictMode's doubled effects.
  if (seen !== online) {
    setSeen(online);
    setPhase(online ? 'back' : 'offline');
  }

  useEffect(() => {
    if (phase !== 'back') return;
    const timer = setTimeout(() => setPhase('online'), backOnlineMs);
    return () => clearTimeout(timer);
  }, [phase, backOnlineMs]);

  // The live region stays mounted so a screen reader announces each change of its text; it is empty while online.
  const offline = phase === 'offline';
  const back = phase === 'back';
  return (
    <div
      role="status"
      data-slot="offline-banner"
      data-state={phase}
      className={cn(
        (offline || back) &&
          'flex min-h-8 items-center justify-center gap-2 border-b px-[max(var(--page-x),env(safe-area-inset-left))] py-1 text-caption font-medium',
        offline && 'bg-muted text-foreground',
        back && 'bg-success text-success-foreground',
        className,
      )}
    >
      {/* Each text has its own element: page translation replaces bare text, and React cannot remove it then (#340). */}
      {offline ? (
        <>
          <OfflineIcon className="size-4 shrink-0" aria-hidden />
          <span>You are offline</span>
        </>
      ) : null}
      {back ? <span>Back online</span> : null}
    </div>
  );
}

export { OfflineBanner };
