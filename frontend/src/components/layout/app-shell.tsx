// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/layout/
import type * as React from 'react';
import { useCallback, useId, useRef, useState } from 'react';
import { Link } from 'react-router';

import { CurrentAppIcon } from '../../lib/apps';
import { ICON_SIZE, MenuIcon, MoreIcon, SearchIcon } from '../../lib/icons';
import { DARK_ONLY } from '../../lib/theme-config';
import { cn } from '../../lib/utils';
import { type SearchContent,SearchDialog } from '../search/search-dialog';
import type { SearchPage } from '../search/search-match';
import { useSearchShortcut } from '../search/use-search-shortcut';
import { Button } from '../ui/button';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from '../ui/sheet';
import { AiShell } from './ai-shell';
import { AppSwitcher } from './app-switcher';
import { BottomTabBar } from './bottom-tab-bar';
import { type NavItem, useNavActive } from './nav-item';
import { NavigationRail } from './navigation-rail';
import { ThemeToggle } from './theme-toggle';

// The common app frame (docs/layout.md): top bar, main menu (LNB), content and footer.
// From md (768px) the menu is a fixed sidebar; below it opens as a sheet from the left.
// The header adds the top safe-area inset to its 3.5rem, so the sidebar's top and height add it too (#686).
// Only the app name and icon differ between apps; menu items come from the app's own page list.

export type { NavItem };

function NavEntry({ to, label, icon: Icon, end, activePaths, onNavigate }: NavItem & { onNavigate?: (() => void) | undefined }) {
  const active = useNavActive({ to, end, activePaths });
  return (
    <Link
      to={to}
      onClick={onNavigate}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'flex min-h-10 items-center gap-3 rounded-md px-3 text-body-sm outline-none pointer-coarse:min-h-12 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:ring-[3px] focus-visible:ring-sidebar-ring/50',
        active && 'bg-sidebar-accent font-medium text-sidebar-accent-foreground',
      )}
    >
      {Icon ? <Icon className={cn(ICON_SIZE.menu, 'shrink-0')} aria-hidden /> : null}
      {label}
    </Link>
  );
}

function NavItems({ items, onNavigate }: { items: NavItem[]; onNavigate?: (() => void) | undefined }) {
  return (
    <ul className="flex flex-col gap-1">
      {items.map((item) => (
        <li key={item.to}>
          <NavEntry {...item} onNavigate={onNavigate} />
        </li>
      ))}
    </ul>
  );
}

// Neighbouring items with the same `group` form one run. An app without groups gets one plain run (the flat list).
function runsOf(items: NavItem[]): { group: string | undefined; items: NavItem[] }[] {
  const runs: { group: string | undefined; items: NavItem[] }[] = [];
  for (const item of items) {
    const last = runs[runs.length - 1];
    if (last && last.group === item.group) last.items.push(item);
    else runs.push({ group: item.group, items: [item] });
  }
  return runs;
}

function NavList({ items, onNavigate }: { items: NavItem[]; onNavigate?: (() => void) | undefined }) {
  const runs = runsOf(items);
  const idPrefix = useId();
  if (runs.every((run) => run.group === undefined)) {
    return (
      <div className="p-2">
        <NavItems items={items} onNavigate={onNavigate} />
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-3 p-2">
      {runs.map((run, index) => {
        const headingId = `${idPrefix}-group-${index}`;
        return (
          <div key={`${index}-${run.group ?? ''}`} role={run.group ? 'group' : undefined} aria-labelledby={run.group ? headingId : undefined}>
            {run.group ? (
              <p id={headingId} className="px-3 pb-1 text-caption font-medium text-muted-foreground">
                {run.group}
              </p>
            ) : null}
            <NavItems items={run.items} onNavigate={onNavigate} />
          </div>
        );
      })}
    </div>
  );
}

function AppShell({
  appName,
  nav,
  pages,
  searchContent,
  searchHighlight,
  searchRecentKey,
  navigation = 'sidebar',
  actions,
  footer,
  children,
}: {
  appName: string;
  nav: NavItem[];
  /** Pages that are not in the menu, found by the top bar search (title, path, keywords). */
  pages?: SearchPage[] | undefined;
  /** The app's own content search for the top bar search; it must stop when `signal` aborts. */
  searchContent?: SearchContent | undefined;
  /** Mark the query words in the search results (#1486). */
  searchHighlight?: boolean | undefined;
  /** localStorage key for the search's recent searches, for example "study-log:search"; not set: none (#1486). */
  searchRecentKey?: string | undefined;
  /**
   * `sidebar` (default): the sidebar from md, a menu sheet below it. `adaptive`: a bottom tab bar under md (768px), a
   * navigation rail from md up to xl (1280px) and the sidebar from xl; the menu sheet is the bar's "More" tab.
   * `bottom-tabs`: the app mounts its own fixed bottom tab bar (3.5rem tall) under md. The sidebar stays from md, the
   * header menu button is hidden under md and the content column leaves room for the bar, so a short page does not
   * scroll (#1487, #1497).
   */
  navigation?: 'sidebar' | 'adaptive' | 'bottom-tabs' | undefined;
  actions?: React.ReactNode | undefined;
  footer?: React.ReactNode | undefined;
  children: React.ReactNode;
}) {
  const adaptive = navigation === 'adaptive';
  // Both modes have a fixed bottom tab bar under md: the shell's own (adaptive) or the app's (bottom-tabs).
  const tabBar = adaptive || navigation === 'bottom-tabs';
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const searchButton = useRef<HTMLButtonElement>(null);
  const searchOpener = useRef<HTMLElement | null>(null);
  // The search has no trigger of its own (it also opens by keyboard), so it hands focus back to whatever opened it.
  const openSearch = useCallback(() => {
    const active = document.activeElement;
    searchOpener.current = active instanceof HTMLElement && active !== document.body ? active : searchButton.current;
    setSearchOpen(true);
  }, []);
  useSearchShortcut(openSearch);
  return (
    <div data-slot="app-shell" className="min-h-dvh bg-background text-foreground">
      <a
        href="#main"
        className="sr-only z-[var(--z-toast)] rounded-md bg-primary px-4 py-2 text-primary-foreground focus:not-sr-only focus:fixed focus:top-[calc(env(safe-area-inset-top)+0.5rem)] focus:left-2"
      >
        Skip to main content
      </a>
      <header className="sticky top-0 z-[var(--z-sticky)] border-b bg-background/95 pt-[env(safe-area-inset-top)] backdrop-blur supports-[backdrop-filter]:bg-background/80">
        <div className="flex h-14 items-center gap-1 min-[360px]:gap-2 pr-[max(env(safe-area-inset-right),var(--page-x))] pl-[max(env(safe-area-inset-left),var(--page-x))]">
          <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className={tabBar ? 'hidden' : 'md:hidden'} aria-label="Open menu">
                <MenuIcon aria-hidden />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-72 bg-sidebar p-0 text-sidebar-foreground">
              <SheetHeader className="border-b">
                <SheetTitle>{appName}</SheetTitle>
                <SheetDescription className="sr-only">Main menu</SheetDescription>
              </SheetHeader>
              <nav aria-label="Main menu" className="overflow-y-auto">
                <NavList items={nav} onNavigate={() => setMenuOpen(false)} />
              </nav>
            </SheetContent>
          </Sheet>
          <Link
            to="/"
            aria-label={appName}
            title={appName}
            className="flex min-h-11 min-w-11 cursor-pointer items-center justify-center pointer-coarse:min-h-12 pointer-coarse:min-w-12 max-[359px]:min-w-0 rounded-md px-2 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            <CurrentAppIcon className={ICON_SIZE.feature} aria-hidden />
          </Link>
          <div className="ml-auto flex items-center gap-1">
            <Button variant="ghost" size="icon" ref={searchButton}
              aria-label="Search this app" aria-keyshortcuts="Control+K Meta+K /" onClick={openSearch}>
              <SearchIcon aria-hidden />
            </Button>
            {actions}
            <AiShell />
            <AppSwitcher />
            {/* A dark-only app (ADR-0011) has no mode to choose. */}
            {!DARK_ONLY && <ThemeToggle />}
          </div>
        </div>
      </header>
      <SearchDialog open={searchOpen} onOpenChange={setSearchOpen} nav={nav} pages={pages} searchContent={searchContent} highlight={searchHighlight} recentKey={searchRecentKey}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          searchOpener.current?.focus();
        }}
      />
      <div className={adaptive ? 'md:grid md:grid-cols-[5rem_minmax(0,1fr)] xl:grid-cols-[15rem_minmax(0,1fr)]' : 'md:grid md:grid-cols-[15rem_minmax(0,1fr)]'}>
        {adaptive ? (
          <aside className="sticky top-[calc(3.5rem+env(safe-area-inset-top))] hidden h-[calc(100dvh-3.5rem-env(safe-area-inset-top))] overflow-y-auto border-r bg-sidebar md:block">
            <NavigationRail label="Main menu" items={nav} className="xl:hidden" />
            <nav aria-label="Main menu" className="hidden text-sidebar-foreground xl:block">
              <NavList items={nav} />
            </nav>
          </aside>
        ) : (
          <aside className="sticky top-[calc(3.5rem+env(safe-area-inset-top))] hidden h-[calc(100dvh-3.5rem-env(safe-area-inset-top))] overflow-y-auto border-r bg-sidebar text-sidebar-foreground md:block">
            <nav aria-label="Main menu">
              <NavList items={nav} />
            </nav>
          </aside>
        )}
        <div
          className={cn(
            'flex min-h-[calc(100dvh-3.5rem-env(safe-area-inset-top))] min-w-0 flex-col',
            // The room for the bar is padding inside the min height, so a short page is exactly one screen tall.
            tabBar && 'max-md:pb-[calc(3.5rem+env(safe-area-inset-bottom))]',
          )}
        >
          <main
            id="main"
            tabIndex={-1}
            className="mx-auto w-full max-w-[var(--content-max)] flex-1 px-[max(var(--page-x),env(safe-area-inset-left))] py-6 outline-none"
          >
            {children}
          </main>
          <footer
            className={cn(
              'border-t px-[max(var(--page-x),env(safe-area-inset-left))] pt-4 pb-[calc(env(safe-area-inset-bottom)+1rem)] text-caption text-muted-foreground',
              // The bar covers the home indicator, so the footer needs no inset of its own under md.
              tabBar && 'max-md:pb-4',
            )}
          >
            {footer ?? appName}
          </footer>
        </div>
      </div>
      {adaptive ? (
        <BottomTabBar
          label="Main menu"
          items={nav}
          more={{ onClick: () => setMenuOpen(true), icon: MoreIcon }}
          className="fixed inset-x-0 bottom-0 z-[var(--z-sticky)] md:hidden"
        />
      ) : null}
    </div>
  );
}

export { AppShell };
