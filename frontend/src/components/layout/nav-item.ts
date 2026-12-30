// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/layout/
import type { LucideIcon } from 'lucide-react';
import { matchPath, useLocation, useMatch, useResolvedPath } from 'react-router';

// One page of the app's menu. The app shell, the bottom tab bar and the navigation rail share it, so all three mark
// the same page as current.
export type NavItem = {
  to: string;
  label: string;
  icon?: LucideIcon | undefined;
  end?: boolean | undefined;
  /**
   * More paths the item stands for. The item is also the current page on each of these paths and everything below
   * them, so one item can cover an area whose pages keep their own addresses. `/a` matches `/a` and `/a/b`, not `/ab`.
   */
  activePaths?: string[] | undefined;
  /**
   * Heading for a run of items. Neighbouring items with the same `group` share one heading in the sidebar and the menu
   * sheet; items without a group stay a plain list. The bottom tab bar and the rail ignore it.
   */
  group?: string | undefined;
};

const isUnder = (pathname: string, path: string) =>
  pathname === path || pathname.startsWith(`${path.replace(/\/$/, '')}/`);

/** True when the item is the current page: its own path (exact for `/`) or one of its `activePaths`. */
export function useNavActive({ to, end, activePaths }: Pick<NavItem, 'to' | 'end' | 'activePaths'>): boolean {
  const { pathname } = useLocation();
  const own = useMatch({ path: useResolvedPath(to).pathname, end: end ?? to === '/' });
  return own !== null || (activePaths?.some((path) => isUnder(pathname, path)) ?? false);
}

/** The menu item for a path without hooks (the longest matching address wins), or undefined. Same rule as useNavActive. */
export function currentNavItem(items: NavItem[], pathname: string): NavItem | undefined {
  let best: NavItem | undefined;
  for (const item of items) {
    const own = matchPath({ path: item.to, end: item.end ?? item.to === '/' }, pathname) !== null;
    const area = item.activePaths?.some((path) => isUnder(pathname, path)) ?? false;
    if ((own || area) && (!best || item.to.length > best.to.length)) best = item;
  }
  return best;
}
