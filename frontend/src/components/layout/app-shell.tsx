// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/layout/
import type * as React from 'react';
import { useCallback, useId, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router';

import { APPS, CURRENT_APP, CurrentAppIcon } from '../../lib/apps';
import { ConfirmIcon, ICON_SIZE, MenuIcon, MoreIcon, SearchIcon } from '../../lib/icons';
import { DARK_ONLY } from '../../lib/theme-config';
import { AppNameContext, useTitleEntry } from '../../lib/use-page-title';
import { cn } from '../../lib/utils';
import { AppErrorBoundary } from '../error-screens/error-screens';
import { ActivityIndicator } from '../load-state/load-state';
import { OfflineBanner } from '../offline-banner/offline-banner';
import { type SearchContent,SearchDialog } from '../search/search-dialog';
import type { SearchPage } from '../search/search-match';
import { useSearchShortcut } from '../search/use-search-shortcut';
import { ThemeSwitcher } from '../settings/theme-switcher';
import { IconButton } from '../ui/icon-button';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from '../ui/sheet';
import { TooltipProvider } from '../ui/tooltip';
import { UpdatePrompt } from '../update-prompt/update-prompt';
import { AiShell } from './ai-shell';
import { AppSwitcher } from './app-switcher';
import { BottomTabBar } from './bottom-tab-bar';
import { currentNavItem, type NavItem, useNavActive } from './nav-item';
import { NavigationRail } from './navigation-rail';
import { ThemeToggle } from './theme-toggle';

// The common app frame (docs/layout.md): top bar, main menu (LNB), content and footer.
// From md (768px) the menu is a fixed sidebar; below it opens as a sheet from the left.
// The header adds the top safe-area inset to its 3.5rem, so the sidebar's top and height add it too (#686).
// Below md the bar has no room for every control on a 360px phone, so the app switcher and the theme choice are in that
// sheet instead (#389).
// Only the app name and icon differ between apps; menu items come from the app's own page list.

export type { NavItem };

const MENU_ITEM =
  'flex min-h-10 items-center gap-3 rounded-md px-3 text-body-sm outline-none pointer-coarse:min-h-12 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:ring-[3px] focus-visible:ring-sidebar-ring';

/** Whether the app has an app switcher or a theme choice at all. */
const HAS_APPS = APPS.length >= 2;
const HAS_EXTRAS = HAS_APPS || !DARK_ONLY;

function NavEntry({ to, label, icon: Icon, end, activePaths, onNavigate }: NavItem & { onNavigate?: (() => void) | undefined }) {
  const active = useNavActive({ to, end, activePaths });
  return (
    <Link
      to={to}
      onClick={onNavigate}
      aria-current={active ? 'page' : undefined}
      className={cn(
        MENU_ITEM,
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

// The part of the menu sheet under the pages: the other apps and the theme, which the top bar shows from md up.
function AppsAndTheme({ onThemeChange }: { onThemeChange: () => void }) {
  if (!HAS_EXTRAS) return null;
  return (
    <div className="flex flex-col gap-3 border-t p-2 pb-[calc(env(safe-area-inset-bottom)+0.5rem)]">
      {HAS_APPS ? (
        <nav aria-label="Apps">
          <p aria-hidden className="px-3 pb-1 text-caption font-medium text-muted-foreground">
            Apps
          </p>
          <ul className="flex flex-col gap-1">
            {APPS.map(({ name, label, href }) => {
              const current = name === CURRENT_APP;
              return (
                <li key={name}>
                  <a href={href} aria-current={current ? 'page' : undefined} className={cn(MENU_ITEM, current && 'font-medium')}>
                    <span className="flex-1">{label}</span>
                    {current ? <ConfirmIcon className={ICON_SIZE.menu} aria-hidden /> : null}
                  </a>
                </li>
              );
            })}
          </ul>
        </nav>
      ) : null}
      {DARK_ONLY ? null : (
        <div className="flex flex-col items-start gap-1 px-3">
          <p aria-hidden className="text-caption font-medium text-muted-foreground">
            Theme
          </p>
          <ThemeSwitcher onValueChange={onThemeChange} />
        </div>
      )}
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
  guardNavigation,
  onError,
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
   * Asked before a search result opens another page: it gets the navigation and calls it when the person may leave.
   * Pass `guard` from `useUnsavedChanges` while a form has unsaved changes (#404).
   */
  guardNavigation?: ((leave: () => void) => void) | undefined;
  /** Called when a page throws while it renders, for example to send the error to the app's log. The error screen shows either way (#382). */
  onError?: React.ComponentProps<typeof AppErrorBoundary>['onError'];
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
  const { pathname } = useLocation();
  const adaptive = navigation === 'adaptive';
  // The tab title is the current menu item's label unless the page sets its own with `usePageTitle` (#323).
  useTitleEntry(currentNavItem(nav, pathname)?.label, appName, 0);
  // Both modes have a fixed bottom tab bar under md: the shell's own (adaptive) or the app's (bottom-tabs).
  const tabBar = adaptive || navigation === 'bottom-tabs';
  const [menuOpen, setMenuOpen] = useState(false);
  // In the bar the theme menu keeps its own state; a new key makes it read the choice made in the sheet.
  const [themeKey, setThemeKey] = useState(0);
  // What opened the sheet when it was not its own trigger, which is hidden while there is a bottom tab bar.
  const menuOpener = useRef<HTMLElement | null>(null);
  const openMenu = (event: React.MouseEvent<HTMLElement>) => {
    menuOpener.current = event.currentTarget;
    setMenuOpen(true);
  };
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
    <AppNameContext.Provider value={appName}>
    <TooltipProvider>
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
              <IconButton label="Open menu" side="bottom" className={tabBar ? 'hidden' : 'md:hidden'}>
                <MenuIcon aria-hidden />
              </IconButton>
            </SheetTrigger>
            <SheetContent
              side="left"
              className="w-72 bg-sidebar p-0 text-sidebar-foreground"
              onCloseAutoFocus={(event) => {
                const opener = menuOpener.current;
                menuOpener.current = null;
                if (!opener) return;
                event.preventDefault();
                opener.focus();
              }}
            >
              <SheetHeader className="border-b">
                <SheetTitle>{appName}</SheetTitle>
                <SheetDescription className="sr-only">Main menu</SheetDescription>
              </SheetHeader>
              <div className="min-h-0 flex-1 overflow-y-auto">
                <nav aria-label="Main menu">
                  <NavList items={nav} onNavigate={() => setMenuOpen(false)} />
                </nav>
                <AppsAndTheme onThemeChange={() => setThemeKey((key) => key + 1)} />
              </div>
            </SheetContent>
          </Sheet>
          <Link
            to="/"
            aria-label={appName}
            title={appName}
            className="flex min-h-11 min-w-11 cursor-pointer items-center justify-center pointer-coarse:min-h-12 pointer-coarse:min-w-12 max-[359px]:min-w-0 rounded-md px-2 outline-none focus-visible:ring-[3px] focus-visible:ring-ring"
          >
            <CurrentAppIcon className={ICON_SIZE.feature} aria-hidden />
          </Link>
          {/* Any slow request or tracked work shows a spinner here; the slot is reserved so the bar does not move (#313). */}
          <ActivityIndicator />

          <div className="ml-auto flex items-center gap-1">
            <IconButton label="Search this app" side="bottom" ref={searchButton}
              aria-keyshortcuts="Control+K Meta+K /" onClick={openSearch}>
              <SearchIcon aria-hidden />
            </IconButton>
            {actions}
            <AiShell />
            <div className="hidden items-center gap-1 md:flex">
              <AppSwitcher />
              {/* A dark-only app (ADR-0011) has no mode to choose. */}
              {!DARK_ONLY && <ThemeToggle key={themeKey} />}
            </div>
            {/* With a bottom tab bar there is no menu button in the bar, so the sheet needs a way in. */}
            {tabBar && HAS_EXTRAS ? (
              <IconButton label="Apps and theme" side="bottom" className="md:hidden" onClick={openMenu}>
                <MoreIcon aria-hidden />
              </IconButton>
            ) : null}
          </div>
        </div>
      </header>
      {/* Under the top bar while offline, so people know before they press Save (#321). */}
      <OfflineBanner />
      {/* A new deploy is ready: "Reload" when it suits the person, before a lazy page fails to load (#322). */}
      <UpdatePrompt />
      <SearchDialog open={searchOpen} onOpenChange={setSearchOpen} nav={nav} pages={pages} searchContent={searchContent} highlight={searchHighlight} recentKey={searchRecentKey} guardNavigation={guardNavigation}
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
            {/* A page that throws shows the error screen inside the frame; another page clears it (#312). */}
            <AppErrorBoundary resetKey={pathname} onError={onError}>{children}</AppErrorBoundary>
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
          more={{ onClick: openMenu, icon: MoreIcon, active: menuOpen || undefined }}
          className="fixed inset-x-0 bottom-0 z-[var(--z-sticky)] md:hidden"
        />
      ) : null}
    </div>
    </TooltipProvider>
    </AppNameContext.Provider>
  );
}

export { AppShell };
