// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/lib/
import { useEffect, useRef, useState } from 'react';

// Tells an open page that a new version was deployed (#322). A Vite build names its entry script with a content hash
// (`/assets/index-3f9a1c.js`), so the build id is the list of module script addresses in `index.html`. The running page's id
// comes from its own `<script type="module" src>` tags; the server's from a fresh `/index.html`. No app change is needed.
// A dev server serves `/src/main.tsx` both times, so it never reports an update.

const DEFAULT_INTERVAL_MS = 5 * 60 * 1000;

function normalise(src: string): string {
  try {
    return new URL(src, window.location.href).pathname;
  } catch {
    return src;
  }
}

/** The build id of the running page: its module script addresses, sorted and joined; empty when it has none. */
export function pageBuildId(doc: Document = document): string {
  return Array.from(doc.querySelectorAll<HTMLScriptElement>('script[type="module"][src]'))
    .map((script) => normalise(script.getAttribute('src') ?? ''))
    .sort()
    .join('\n');
}

/** The build id inside an `index.html` text, in the same form as `pageBuildId`; empty when it has no module script. */
export function htmlBuildId(html: string): string {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  return pageBuildId(doc);
}

export type UpdateCheckOptions = {
  /** Milliseconds between checks while the tab is visible. Default 5 minutes. */
  intervalMs?: number | undefined;
  /** Where the current `index.html` is served. Default `/index.html`. */
  url?: string | undefined;
  /** Set false to stop checking (for example in a test or a kiosk). Default true. */
  enabled?: boolean | undefined;
};

/**
 * Checks on an interval and whenever the tab becomes visible whether the server now serves another build than the one running.
 * Returns the new version's id once it differs (a new id per deploy), else `undefined`. Nothing runs while the tab is hidden, and a
 * failed check (offline, server error, a page without a module script) stays silent and is tried again next time.
 * It uses `fetch` directly on purpose: a check nobody asked for must not light the top bar spinner (#313).
 */
export function useUpdateCheck({
  intervalMs = DEFAULT_INTERVAL_MS,
  url = '/index.html',
  enabled = true,
}: UpdateCheckOptions = {}): string | undefined {
  const [latest, setLatest] = useState<string | undefined>();
  const running = useRef<string | undefined>(undefined);
  running.current ??= pageBuildId();

  useEffect(() => {
    if (!enabled || !running.current) return;
    let stopped = false;
    let busy = false;
    const check = async () => {
      if (document.visibilityState === 'hidden' || busy) return;
      busy = true;
      try {
        const response = await fetch(url, { cache: 'no-store' });
        if (!response.ok) return;
        const id = htmlBuildId(await response.text());
        if (!stopped && id && id !== running.current) setLatest(id);
      } catch {
        // Silent: the next check tries again.
      } finally {
        busy = false;
      }
    };
    const timer = setInterval(() => void check(), intervalMs);
    const onVisible = () => {
      if (document.visibilityState === 'visible') void check();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      stopped = true;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [enabled, intervalMs, url]);

  return latest;
}
