// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/layout/
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, expect, test, vi } from 'vitest';

import { beginActivity } from '../../lib/activity';
import { DayLogIcon, HomeIcon } from '../../lib/icons';
import { DARK_ONLY } from '../../lib/theme-config';
import { usePageTitle } from '../../lib/use-page-title';
import { IconButton } from '../ui/icon-button';
import { AppShell, type NavItem } from './app-shell';

const nav: NavItem[] = [
  { to: '/', label: 'Overview', icon: HomeIcon },
  { to: '/journal', label: 'Journal', icon: DayLogIcon },
];

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AppShell appName="Sample App" nav={nav}>
        <h1>Page</h1>
      </AppShell>
    </MemoryRouter>,
  );
}

afterEach(() => {
  document.documentElement.className = '';
  localStorage.clear();
});

test('the frame has a skip link, the home link, a main region and a footer', () => {
  renderAt('/');
  expect(screen.getByRole('link', { name: 'Skip to main content' })).toHaveAttribute('href', '#main');
  expect(screen.getByRole('link', { name: 'Sample App' })).toHaveAttribute('href', '/');
  expect(screen.getByRole('main')).toContainElement(screen.getByRole('heading', { level: 1, name: 'Page' }));
  expect(screen.getByRole('contentinfo')).toHaveTextContent('Sample App');
});

test('the sidebar menu marks the current page', () => {
  renderAt('/journal');
  const menu = screen.getByRole('navigation', { name: 'Main menu' });
  expect(within(menu).getByRole('link', { name: 'Journal' })).toHaveAttribute('aria-current', 'page');
  expect(within(menu).getByRole('link', { name: 'Overview' })).not.toHaveAttribute('aria-current');
});

test('the menu button opens the menu as a sheet, and choosing a page closes it', () => {
  renderAt('/');
  fireEvent.click(screen.getByRole('button', { name: 'Open menu' }));
  const sheet = screen.getByRole('dialog', { name: 'Sample App' });
  fireEvent.click(within(sheet).getByRole('link', { name: 'Journal' }));
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(within(screen.getByRole('navigation', { name: 'Main menu' })).getByRole('link', { name: 'Journal' })).toHaveAttribute(
    'aria-current',
    'page',
  );
});

test.skipIf(DARK_ONLY)('the mode menu switches to dark and remembers it', () => {
  renderAt('/');
  fireEvent.keyDown(screen.getByRole('button', { name: 'Theme: System' }), { key: 'Enter' });
  fireEvent.click(screen.getByRole('menuitemradio', { name: 'Dark' }));
  expect(document.documentElement).toHaveClass('dark');
  expect(localStorage.getItem('theme')).toBe('dark');
  expect(screen.getByRole('button', { name: 'Theme: Dark' })).toBeInTheDocument();
});

test.runIf(DARK_ONLY)('a dark-only app has no mode menu', () => {
  renderAt('/');
  expect(screen.queryByRole('button', { name: /Theme/ })).toBeNull();
});

test('the sidebar and the content height include the top safe-area inset the header adds (#686)', () => {
  renderAt('/');
  const sidebar = document.querySelector('aside');
  expect(sidebar).toHaveClass('top-[calc(3.5rem+env(safe-area-inset-top))]', 'h-[calc(100dvh-3.5rem-env(safe-area-inset-top))]');
  expect(screen.getByRole('main').parentElement).toHaveClass('min-h-[calc(100dvh-3.5rem-env(safe-area-inset-top))]');
});

test('the top bar shows the app icon, not the app name; the home link is named by the app name and has a 44px press area (#57)', () => {
  renderAt('/');
  const header = screen.getByRole('banner');
  const home = within(header).getByRole('link', { name: 'Sample App' });
  expect(home).toHaveAttribute('href', '/');
  expect(home).toHaveAttribute('title', 'Sample App');
  expect(home.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
  expect(home).toHaveClass('min-h-11', 'min-w-11', 'cursor-pointer', 'pointer-coarse:min-h-12', 'pointer-coarse:min-w-12');
  expect(header).not.toHaveTextContent('Sample App');
});

test('the app name stays as the menu sheet title and the footer text (#57)', () => {
  renderAt('/');
  expect(screen.getByRole('contentinfo')).toHaveTextContent('Sample App');
  fireEvent.click(screen.getByRole('button', { name: 'Open menu' }));
  expect(screen.getByRole('dialog', { name: 'Sample App' })).toBeInTheDocument();
});

test('menu items are 40px tall, 48px on touch screens (ui-spec)', () => {
  renderAt('/');
  const sidebar = document.querySelector('aside') as HTMLElement;
  const item = within(sidebar).getAllByRole('link')[0];
  expect(item).toHaveClass('min-h-10', 'pointer-coarse:min-h-12');
});

test('the top bar and the footer use the page padding and honour the side safe areas (ui-spec)', () => {
  renderAt('/');
  const row = screen.getByRole('banner').firstElementChild;
  expect(row).toHaveClass('pr-[max(env(safe-area-inset-right),var(--page-x))]', 'pl-[max(env(safe-area-inset-left),var(--page-x))]');
  expect(screen.getByRole('contentinfo')).toHaveClass('px-[max(var(--page-x),env(safe-area-inset-left))]');
});

test('an item with activePaths is the current page on those paths and below them, and only there (#104)', () => {
  const grouped: NavItem[] = [
    { to: '/', label: 'Overview', icon: HomeIcon },
    { to: '/profile', label: 'Profile', icon: DayLogIcon, activePaths: ['/educations', '/careers'] },
  ];
  const mark = (path: string) => {
    const view = render(
      <MemoryRouter initialEntries={[path]}>
        <AppShell appName="Sample App" nav={grouped}>
          <h1>Page</h1>
        </AppShell>
      </MemoryRouter>,
    );
    const menu = within(view.getByRole('navigation', { name: 'Main menu' }));
    const current = menu
      .getAllByRole('link')
      .filter((link) => link.getAttribute('aria-current') === 'page')
      .map((link) => link.textContent);
    view.unmount();
    return current;
  };
  expect(mark('/profile')).toEqual(['Profile']);
  expect(mark('/educations')).toEqual(['Profile']);
  expect(mark('/careers/7/edit')).toEqual(['Profile']);
  // A similar prefix is another page, and the home item stays marked only on '/'.
  expect(mark('/careers-old')).toEqual([]);
  expect(mark('/')).toEqual(['Overview']);
});

function renderAdaptive(path: string, items: NavItem[] = nav) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AppShell appName="Sample App" nav={items} navigation="adaptive">
        <h1>Page</h1>
      </AppShell>
    </MemoryRouter>,
  );
}

test('adaptive navigation has the tab bar, the rail and the sidebar, all marking the current page', () => {
  renderAdaptive('/journal');
  const menus = screen.getAllByRole('navigation', { name: 'Main menu' });
  expect(menus).toHaveLength(3);
  for (const menu of menus) {
    expect(within(menu).getByRole('link', { name: 'Journal' })).toHaveAttribute('aria-current', 'page');
  }
});

test('adaptive navigation hides the header menu button; the default keeps it', () => {
  renderAdaptive('/');
  expect(screen.getByRole('button', { name: 'Open menu' })).toHaveClass('hidden');
  cleanup();
  renderAt('/');
  expect(screen.getByRole('button', { name: 'Open menu' })).toHaveClass('md:hidden');
  expect(screen.getAllByRole('navigation', { name: 'Main menu' })).toHaveLength(1);
});

test('with more than 5 pages the More tab opens the full menu as a sheet', () => {
  const many: NavItem[] = Array.from({ length: 7 }, (_, i) => ({ to: `/p${i}`, label: `Page ${i}` }));
  renderAdaptive('/', many);
  fireEvent.click(screen.getByRole('button', { name: 'More' }));
  const sheet = screen.getByRole('dialog', { name: 'Sample App' });
  expect(within(within(sheet).getByRole('navigation', { name: 'Main menu' })).getAllByRole('link')).toHaveLength(7);
});

function renderBottomTabs() {
  return render(
    <MemoryRouter initialEntries={['/']}>
      <AppShell appName="Sample App" nav={nav} navigation="bottom-tabs">
        <h1>Page</h1>
      </AppShell>
    </MemoryRouter>,
  );
}

test('bottom-tabs hides the header menu button, keeps the sidebar and mounts no bar of its own', () => {
  renderBottomTabs();
  expect(screen.getByRole('button', { name: 'Open menu' })).toHaveClass('hidden');
  expect(screen.getAllByRole('navigation', { name: 'Main menu' })).toHaveLength(1);
  expect(screen.getByRole('complementary')).toHaveClass('md:block');
});

test('a bottom tab bar reserves its room under md in the content column, and the default does not', () => {
  const column = () => screen.getByRole('main').parentElement;
  const footer = () => screen.getByRole('contentinfo');
  renderBottomTabs();
  expect(column()).toHaveClass('max-md:pb-[calc(3.5rem+env(safe-area-inset-bottom))]');
  expect(footer()).toHaveClass('max-md:pb-4');
  cleanup();
  renderAdaptive('/');
  expect(column()).toHaveClass('max-md:pb-[calc(3.5rem+env(safe-area-inset-bottom))]');
  expect(footer()).toHaveClass('max-md:pb-4');
  cleanup();
  renderAt('/');
  expect(column()).not.toHaveClass('max-md:pb-[calc(3.5rem+env(safe-area-inset-bottom))]');
  expect(footer()).not.toHaveClass('max-md:pb-4');
});

test('group headings label runs of items in the sidebar and the menu sheet, and a flat list has none (#262)', () => {
  const grouped: NavItem[] = [
    { to: '/', label: 'Overview', icon: HomeIcon, group: 'Do' },
    { to: '/journal', label: 'Journal', icon: DayLogIcon, group: 'Do' },
    { to: '/plan', label: 'Plan', group: 'Plan' },
  ];
  render(
    <MemoryRouter initialEntries={['/']}>
      <AppShell appName="Sample App" nav={grouped}>
        <h1>Page</h1>
      </AppShell>
    </MemoryRouter>,
  );
  const menu = screen.getByRole('navigation', { name: 'Main menu' });
  expect(within(within(menu).getByRole('group', { name: 'Do' })).getAllByRole('link')).toHaveLength(2);
  expect(within(within(menu).getByRole('group', { name: 'Plan' })).getByRole('link', { name: 'Plan' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Open menu' }));
  expect(within(screen.getByRole('dialog', { name: 'Sample App' })).getByRole('group', { name: 'Do' })).toBeInTheDocument();
  cleanup();
  renderAt('/');
  expect(screen.queryByRole('group')).toBeNull();
});

function Boom(): never {
  throw new Error('render failed');
}

test('a page that throws shows the error screen inside the frame, and another page clears it (#312)', () => {
  const quiet = vi.spyOn(console, 'error').mockImplementation(() => {});
  const onError = vi.fn();
  render(
    <MemoryRouter initialEntries={['/journal']}>
      <Routes>
        <Route
          path="*"
          element={
            <AppShell appName="Sample App" nav={nav} onError={onError}>
              <Routes>
                <Route path="/journal" element={<Boom />} />
                <Route path="/" element={<h1>Overview page</h1>} />
              </Routes>
            </AppShell>
          }
        />
      </Routes>
    </MemoryRouter>,
  );
  const main = screen.getByRole('main');
  expect(within(main).getByRole('alert')).toHaveTextContent('Something went wrong');
  expect(within(main).getByRole('button', { name: 'Reload page' })).toBeInTheDocument();
  // The app can report the crash (#382).
  expect(onError).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ message: 'render failed' }),
    expect.objectContaining({ componentStack: expect.any(String) as string }),
  );
  // The frame still works: the menu leads to another page, which renders again.
  fireEvent.click(within(screen.getByRole('navigation', { name: 'Main menu' })).getByRole('link', { name: 'Overview' }));
  expect(within(main).getByRole('heading', { name: 'Overview page' })).toBeInTheDocument();
  expect(within(main).queryByRole('alert')).toBeNull();
  quiet.mockRestore();
});

test('the top bar shows the loading spinner while a slow request runs (#313)', () => {
  vi.useFakeTimers();
  renderAt('/');
  const header = screen.getByRole('banner');
  expect(within(header).queryByRole('status', { name: 'Loading' })).toBeNull();
  let end!: () => void;
  act(() => {
    end = beginActivity();
  });
  act(() => {
    vi.advanceTimersByTime(300);
  });
  expect(within(header).getByRole('status', { name: 'Loading' })).toBeInTheDocument();
  act(() => {
    end();
  });
  act(() => {
    vi.advanceTimersByTime(500);
  });
  expect(within(header).queryByRole('status', { name: 'Loading' })).toBeNull();
  vi.useRealTimers();
});

test('the top bar icon buttons show a tooltip on keyboard focus and keep their names (#325)', async () => {
  renderAt('/');
  for (const name of ['Open menu', 'Search this app']) {
    const button = screen.getByRole('button', { name });
    act(() => button.focus());
    expect(await screen.findByRole('tooltip')).toHaveTextContent(name);
    act(() => button.blur());
    expect(screen.queryByRole('tooltip')).toBeNull();
  }
});

// The theme menu, the app switcher and the AI button depend on the app's config, so each is checked when it is there.
test('the theme menu, the app switcher and the AI button show a tooltip and keep their names (#333)', async () => {
  renderAt('/');
  const names = [/^Theme: /, 'Switch app', 'AI assistant'];
  let checked = 0;
  for (const name of names) {
    const button = screen.queryByRole('button', { name });
    if (!button) continue;
    checked += 1;
    act(() => button.focus());
    expect(await screen.findByRole('tooltip')).toHaveTextContent(button.getAttribute('aria-label') ?? '');
    act(() => button.blur());
    expect(screen.queryByRole('tooltip')).toBeNull();
  }
  // The theme menu is always there unless the app is dark only.
  if (!DARK_ONLY) expect(checked).toBeGreaterThan(0);
});

test.skipIf(DARK_ONLY)('the theme menu still opens with its tooltip in place (#333)', () => {
  renderAt('/');
  fireEvent.keyDown(screen.getByRole('button', { name: /^Theme: / }), { key: 'Enter' });
  expect(screen.getByRole('menu')).toBeInTheDocument();
});

test('the offline banner shows under the top bar while offline and is gone once back online (#321)', () => {
  vi.useFakeTimers();
  renderAt('/');
  const banner = () => document.querySelector('[data-slot="offline-banner"]') as HTMLElement;
  expect(banner()).toBeEmptyDOMElement();
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
  act(() => {
    window.dispatchEvent(new Event('offline'));
  });
  expect(banner()).toHaveTextContent('You are offline');
  expect(screen.getByRole('banner').nextElementSibling).toBe(banner());
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);
  act(() => {
    window.dispatchEvent(new Event('online'));
  });
  expect(banner()).toHaveTextContent('Back online');
  act(() => {
    vi.advanceTimersByTime(4000);
  });
  expect(banner()).toBeEmptyDOMElement();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

test('the tab title is the current menu label and the app name; a page title wins (#323)', () => {
  document.title = 'index';
  const { unmount } = renderAt('/journal');
  expect(document.title).toBe('Journal · Sample App');
  unmount();
  expect(document.title).toBe('Sample App');
});

test('a page that sets its own title beats the menu label (#323)', () => {
  function Page() {
    usePageTitle('Entry 12');
    return <p>Entry</p>;
  }
  render(
    <MemoryRouter initialEntries={['/journal']}>
      <Routes>
        <Route
          path="*"
          element={
            <AppShell appName="Sample App" nav={nav}>
              <Page />
            </AppShell>
          }
        />
      </Routes>
    </MemoryRouter>,
  );
  expect(document.title).toBe('Entry 12 · Sample App');
});

test('the update prompt shows under the top bar when a new version is deployed (#322)', async () => {
  vi.useFakeTimers();
  document.head.innerHTML = '<script type="module" src="/assets/index-aaa.js"></script>';
  vi.stubGlobal(
    'fetch',
    vi.fn(() =>
      Promise.resolve(
        new Response('<html><head><script type="module" src="/assets/index-bbb.js"></script></head></html>'),
      ),
    ),
  );
  renderAt('/');
  expect(document.querySelector('[data-slot="update-prompt"]')).toBeNull();
  await act(async () => {
    await vi.advanceTimersByTimeAsync(5 * 60 * 1000);
  });
  expect(document.querySelector('[data-slot="update-prompt"]')).toHaveTextContent('A new version is ready');
  expect(screen.getByRole('button', { name: 'Reload' })).toBeInTheDocument();
  document.head.innerHTML = '';
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

test('an IconButton in the page content renders and shows its tooltip, with no error screen (#335)', async () => {
  render(
    <MemoryRouter initialEntries={['/']}>
      <AppShell appName="Sample App" nav={nav}>
        <IconButton label="Delete entry">
          <span aria-hidden>x</span>
        </IconButton>
      </AppShell>
    </MemoryRouter>,
  );
  const main = screen.getByRole('main');
  expect(within(main).queryByRole('alert')).toBeNull();
  const button = within(main).getByRole('button', { name: 'Delete entry' });
  act(() => button.focus());
  expect(await screen.findByRole('tooltip')).toHaveTextContent('Delete entry');
});
