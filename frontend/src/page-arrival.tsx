import { useEffect, useRef } from 'react';
import { useLocation, useNavigationType } from 'react-router';

/**
 * #157 What a full page load does by itself and a client-side one does not: each page has its own document title, and a
 * page opened from a link or the menu starts at the top with the focus on its heading, so a screen reader hears the
 * change. Back and forward keep what the browser does. Render it before the routes: a page that moves the focus itself
 * (the keep-or-sell card) then has the last word.
 */
export function PageArrival({ appName, titles }: { appName: string; titles: Map<string, string> }) {
  const { pathname } = useLocation();
  const type = useNavigationType();
  const shown = useRef(pathname);
  const title = titles.get(pathname);
  useEffect(() => {
    document.title = title ? `${title} · ${appName}` : appName;
  }, [title, appName]);
  useEffect(() => {
    if (shown.current === pathname) return;
    shown.current = pathname;
    if (type !== 'PUSH') return;
    window.scrollTo(0, 0);
    const target = document.getElementById('page-title') ?? document.getElementById('main');
    target?.focus({ preventScroll: true });
  }, [pathname, type]);
  return null;
}
