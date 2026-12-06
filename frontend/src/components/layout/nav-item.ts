// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/layout/
import type { LucideIcon } from 'lucide-react';
import { useLocation, useMatch, useResolvedPath } from 'react-router';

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
};

const isUnder = (pathname: string, path: string) =>
  pathname === path || pathname.startsWith(`${path.replace(/\/$/, '')}/`);

/** True when the item is the current page: its own path (exact for `/`) or one of its `activePaths`. */
export function useNavActive({ to, end, activePaths }: Pick<NavItem, 'to' | 'end' | 'activePaths'>): boolean {
  const { pathname } = useLocation();
  const own = useMatch({ path: useResolvedPath(to).pathname, end: end ?? to === '/' });
  return own !== null || (activePaths?.some((path) => isUnder(pathname, path)) ?? false);
}
