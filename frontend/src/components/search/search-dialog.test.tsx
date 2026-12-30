// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/search/
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router';
import { afterEach, expect, test, vi } from 'vitest';

import { DayLogIcon, HomeIcon } from '../../lib/icons';
import { AppShell, type NavItem } from '../layout/app-shell';
import { UnsavedChangesDialog } from '../unsaved-changes/unsaved-changes-dialog';
import { useUnsavedChanges } from '../unsaved-changes/use-unsaved-changes';
import type { SearchResult } from './search-match';

const nav: NavItem[] = [
  { to: '/', label: 'Overview', icon: HomeIcon },
  { to: '/journal', label: 'Journal', icon: DayLogIcon },
];

function Where() {
  return <p data-testid="where">{useLocation().pathname}</p>;
}

function renderShell(props: Partial<React.ComponentProps<typeof AppShell>> = {}) {
  return render(
    <MemoryRouter initialEntries={['/']}>
      <AppShell appName="Sample App" nav={nav} {...props}>
        <Where />
      </AppShell>
    </MemoryRouter>,
  );
}

const searchBox = () => screen.getByRole('combobox', { name: 'Search this app' });

afterEach(() => {
  vi.useRealTimers();
});

test('the top bar search does not take the name of an app search button or field (#91)', () => {
  render(
    <MemoryRouter initialEntries={['/']}>
      <AppShell appName="Sample App" nav={nav}>
        <label htmlFor="app-search">Search</label>
        <input id="app-search" type="search" />
        <button type="button">Search</button>
      </AppShell>
    </MemoryRouter>,
  );
  expect(screen.getByLabelText('Search')).toHaveAttribute('id', 'app-search');
  expect(screen.getAllByRole('button', { name: 'Search' })).toHaveLength(1);
  expect(screen.getByRole('button', { name: 'Search this app' })).toBeInTheDocument();
});

test('the top bar button opens the search and Escape closes it and returns focus', async () => {
  renderShell();
  const button = screen.getByRole('button', { name: 'Search this app' });
  button.focus();
  fireEvent.click(button);
  expect(searchBox()).toBeInTheDocument();
  fireEvent.keyDown(searchBox(), { key: 'Escape' });
  expect(screen.queryByRole('combobox', { name: 'Search this app' })).toBeNull();
  await waitFor(() => expect(button).toHaveFocus());
});

test('Ctrl+K and Cmd+K open it, and "/" opens it except while typing in a field', () => {
  renderShell({ actions: <input aria-label="Notes" /> });
  fireEvent.keyDown(document.body, { key: 'k', ctrlKey: true });
  expect(searchBox()).toBeInTheDocument();
  fireEvent.keyDown(searchBox(), { key: 'Escape' });
  fireEvent.keyDown(document.body, { key: 'k', metaKey: true });
  expect(searchBox()).toBeInTheDocument();
  fireEvent.keyDown(searchBox(), { key: 'Escape' });

  fireEvent.keyDown(screen.getByRole('textbox', { name: 'Notes' }), { key: '/' });
  expect(screen.queryByRole('combobox', { name: 'Search this app' })).toBeNull();
  fireEvent.keyDown(document.body, { key: '/' });
  expect(searchBox()).toBeInTheDocument();
});

test('an app without pages or searchContent still searches its menus', () => {
  renderShell();
  fireEvent.click(screen.getByRole('button', { name: 'Search this app' }));
  fireEvent.change(searchBox(), { target: { value: 'jour' } });
  const list = screen.getByRole('listbox', { name: 'Search results' });
  expect(list).toHaveTextContent('Journal');
  expect(screen.getAllByRole('option')).toHaveLength(1);
  expect(screen.getByRole('group', { name: 'Menus' })).toBeInTheDocument();
});

test('a page that is not in the menu is found by its title or keyword', () => {
  renderShell({
    pages: [{ title: 'Backup', path: '/settings/backup', keywords: ['export', 'download'] }],
  });
  fireEvent.click(screen.getByRole('button', { name: 'Search this app' }));
  fireEvent.change(searchBox(), { target: { value: 'export' } });
  expect(screen.getByRole('group', { name: 'Pages' })).toBeInTheDocument();
  expect(screen.getByRole('option', { name: 'Backup' })).toBeInTheDocument();
});

test('arrows move, Enter opens the result and closes the search, and the count is announced', () => {
  renderShell();
  fireEvent.click(screen.getByRole('button', { name: 'Search this app' }));
  fireEvent.change(searchBox(), { target: { value: 'o' } });
  const options = screen.getAllByRole('option');
  expect(options).toHaveLength(2);
  expect(screen.getByRole('status', { name: '' })).toHaveTextContent('2 results');
  expect(searchBox()).toHaveAttribute('aria-activedescendant', options[0]?.id);
  fireEvent.keyDown(searchBox(), { key: 'ArrowDown' });
  expect(options[1]).toHaveAttribute('aria-selected', 'true');
  fireEvent.keyDown(searchBox(), { key: 'Enter' });
  expect(screen.getByTestId('where')).toHaveTextContent('/journal');
  expect(screen.queryByRole('combobox', { name: 'Search this app' })).toBeNull();
});

test('content results come from searchContent after a pause, with the query and an abort signal', async () => {
  vi.useFakeTimers();
  const results: SearchResult[] = [
    { title: 'Bench press log', href: '/journal/42', kind: 'content', snippet: 'Heavy day' },
  ];
  const searchContent = vi.fn((query: string, signal: AbortSignal) => {
    void query;
    void signal;
    return Promise.resolve(results);
  });
  renderShell({ searchContent });
  fireEvent.click(screen.getByRole('button', { name: 'Search this app' }));
  fireEvent.change(searchBox(), { target: { value: 'bench' } });
  expect(searchContent).not.toHaveBeenCalled();
  await act(async () => {
    await vi.advanceTimersByTimeAsync(300);
  });
  expect(searchContent).toHaveBeenCalledTimes(1);
  expect(searchContent.mock.calls[0]?.[0]).toBe('bench');
  expect(searchContent.mock.calls[0]?.[1]).toBeInstanceOf(AbortSignal);
  expect(screen.getByRole('group', { name: 'Content' })).toBeInTheDocument();
  expect(screen.getByRole('option', { name: /Bench press log/ })).toBeInTheDocument();
  expect(screen.getByRole('status', { name: '' })).toHaveTextContent('1 result');
  fireEvent.click(screen.getByRole('option', { name: /Bench press log/ }));
  expect(screen.getByTestId('where')).toHaveTextContent('/journal/42');
});

test('a new query aborts the previous content request', async () => {
  vi.useFakeTimers();
  const signals: AbortSignal[] = [];
  const searchContent = vi.fn((_query: string, signal: AbortSignal) => {
    signals.push(signal);
    return new Promise<SearchResult[]>(() => {});
  });
  renderShell({ searchContent });
  fireEvent.click(screen.getByRole('button', { name: 'Search this app' }));
  fireEvent.change(searchBox(), { target: { value: 'a' } });
  await act(async () => {
    await vi.advanceTimersByTimeAsync(300);
  });
  expect(screen.getByRole('status', { name: 'Searching content' })).toBeInTheDocument();
  fireEvent.change(searchBox(), { target: { value: 'ab' } });
  await act(async () => {
    await vi.advanceTimersByTimeAsync(300);
  });
  expect(signals).toHaveLength(2);
  expect(signals[0]?.aborted).toBe(true);
  expect(signals[1]?.aborted).toBe(false);
});

test('a failed content search shows a retry that asks again', async () => {
  let calls = 0;
  const searchContent = vi.fn(() => {
    calls += 1;
    return calls === 1 ? Promise.reject(new Error('offline')) : Promise.resolve<SearchResult[]>([]);
  });
  renderShell({ searchContent });
  fireEvent.click(screen.getByRole('button', { name: 'Search this app' }));
  fireEvent.change(searchBox(), { target: { value: 'zzz' } });
  fireEvent.click(await screen.findByRole('button', { name: 'Try again' }, { timeout: 2000 }));
  await waitFor(() => expect(searchContent).toHaveBeenCalledTimes(2));
  expect(await screen.findByText(/No results for/)).toBeInTheDocument();
});

test('no match says so and announces it', () => {
  renderShell();
  fireEvent.click(screen.getByRole('button', { name: 'Search this app' }));
  fireEvent.change(searchBox(), { target: { value: 'zzz' } });
  expect(screen.getByRole('status', { name: '' })).toHaveTextContent('No results');
  expect(screen.getByText(/No results for/)).toBeInTheDocument();
});

function openSearch() {
  fireEvent.click(screen.getByRole('button', { name: 'Search this app' }));
}

test('highlight marks the query words in titles; without it there are no marks', () => {
  const pages = [{ title: 'Reading history', path: '/history' }];
  renderShell({ pages, searchHighlight: true });
  openSearch();
  fireEvent.change(searchBox(), { target: { value: 'hist' } });
  const marks = screen.getAllByText('hist', { selector: 'mark' });
  expect(marks).toHaveLength(1);
  expect(screen.getByRole('option', { name: 'Reading history' })).toBeInTheDocument();
  cleanup();
  renderShell({ pages });
  openSearch();
  fireEvent.change(searchBox(), { target: { value: 'hist' } });
  expect(document.querySelector('mark')).toBeNull();
});

test('highlight also marks the snippet of a content result', async () => {
  vi.useFakeTimers();
  const searchContent = vi.fn(() =>
    Promise.resolve([
      { title: 'Note', href: '/n/1', kind: 'content' as const, snippet: 'a quiet morning' },
    ]),
  );
  renderShell({ searchContent, searchHighlight: true });
  openSearch();
  fireEvent.change(searchBox(), { target: { value: 'quiet' } });
  await act(async () => {
    await vi.advanceTimersByTimeAsync(300);
  });
  expect(screen.getByText('quiet', { selector: 'mark' })).toBeInTheDocument();
});

test('recent searches are saved when a result is opened, shown while the box is empty, and can be removed or cleared', () => {
  window.localStorage.clear();
  renderShell({ searchRecentKey: 'test:search' });
  openSearch();
  expect(screen.queryByRole('region', { name: 'Recent searches' })).toBeNull();
  fireEvent.change(searchBox(), { target: { value: 'journal' } });
  fireEvent.keyDown(searchBox(), { key: 'Enter' });
  expect(window.localStorage.getItem('test:search')).toBe('["journal"]');
  openSearch();
  const recent = screen.getByRole('region', { name: 'Recent searches' });
  fireEvent.click(screen.getByRole('button', { name: 'journal' }));
  expect(searchBox()).toHaveValue('journal');
  expect(searchBox()).toHaveFocus();
  expect(screen.queryByRole('region', { name: 'Recent searches' })).toBeNull();
  fireEvent.change(searchBox(), { target: { value: '' } });
  screen.getByRole('button', { name: 'Remove journal' }).focus();
  fireEvent.click(screen.getByRole('button', { name: 'Remove journal' }));
  expect(searchBox()).toHaveFocus();
  expect(window.localStorage.getItem('test:search')).toBe('[]');
  expect(recent).toBeDefined();
});

test('without a recentKey nothing is saved or shown', () => {
  window.localStorage.clear();
  renderShell();
  openSearch();
  fireEvent.change(searchBox(), { target: { value: 'journal' } });
  fireEvent.keyDown(searchBox(), { key: 'Enter' });
  expect(window.localStorage.length).toBe(0);
  openSearch();
  expect(screen.queryByRole('region', { name: 'Recent searches' })).toBeNull();
});

test('a result that is not a web address does not navigate; web and in-app addresses still do (#352)', async () => {
  const assign = vi.fn();
  const original = window.location;
  Object.defineProperty(window, 'location', {
    configurable: true,
    // An app with the AI panel also reads the protocol and the host name.
    value: {
      href: 'http://localhost/',
      origin: 'http://localhost',
      protocol: 'http:',
      hostname: 'localhost',
      assign,
    },
  });
  const open = async (href: string) => {
    renderShell({
      searchContent: () => Promise.resolve([{ title: 'Found', href, kind: 'content' }]),
    });
    fireEvent.click(screen.getByRole('button', { name: 'Search this app' }));
    fireEvent.change(searchBox(), { target: { value: 'found' } });
    fireEvent.click(await screen.findByRole('option', { name: /Found/ }));
    const where = screen.getByTestId('where').textContent;
    cleanup();
    return where;
  };
  try {
    for (const href of [
      'javascript:alert(1)',
      ' JavaScript:alert(1)',
      'java\tscript:alert(1)',
      'data:text/html,x',
    ]) {
      expect(await open(href)).toBe('/');
    }
    expect(assign).not.toHaveBeenCalled();
    expect(await open('/journal')).toBe('/journal');
    await open('https://example.com/a');
    await open('//example.org/b');
    expect(assign.mock.calls).toEqual([['https://example.com/a'], ['http://example.org/b']]);
  } finally {
    Object.defineProperty(window, 'location', { configurable: true, value: original });
  }
});

test('guardNavigation gets the navigation, and the page changes only when it calls leave (#404)', async () => {
  const guardNavigation = vi.fn<(leave: () => void) => void>();
  renderShell({ guardNavigation });
  openSearch();
  fireEvent.change(searchBox(), { target: { value: 'journal' } });
  fireEvent.keyDown(searchBox(), { key: 'Enter' });
  expect(screen.queryByRole('combobox', { name: 'Search this app' })).toBeNull();
  await waitFor(() => expect(guardNavigation).toHaveBeenCalledTimes(1));
  expect(screen.getByTestId('where').textContent).toBe('/');
  act(() => guardNavigation.mock.calls[0]?.[0]());
  expect(screen.getByTestId('where').textContent).toBe('/journal');
});

test('closing the search without choosing a result does not call guardNavigation (#404)', async () => {
  const guardNavigation = vi.fn<(leave: () => void) => void>();
  renderShell({ guardNavigation });
  const button = screen.getByRole('button', { name: 'Search this app' });
  button.focus();
  fireEvent.click(button);
  fireEvent.keyDown(searchBox(), { key: 'Escape' });
  await waitFor(() => expect(button).toHaveFocus());
  expect(guardNavigation).not.toHaveBeenCalled();
});

test('guardNavigation also holds back a result on another site, and never sees a refused address (#404)', async () => {
  const assign = vi.fn();
  const original = window.location;
  Object.defineProperty(window, 'location', {
    configurable: true,
    // An app with the AI panel also reads the protocol and the host name.
    value: {
      href: 'http://localhost/',
      origin: 'http://localhost',
      protocol: 'http:',
      hostname: 'localhost',
      assign,
    },
  });
  const guardNavigation = vi.fn<(leave: () => void) => void>();
  const choose = async (href: string) => {
    renderShell({
      guardNavigation,
      searchContent: () => Promise.resolve([{ title: 'Found', href, kind: 'content' }]),
    });
    const button = screen.getByRole('button', { name: 'Search this app' });
    button.focus();
    fireEvent.click(button);
    fireEvent.change(searchBox(), { target: { value: 'found' } });
    fireEvent.click(await screen.findByRole('option', { name: /Found/ }));
    await waitFor(() => expect(button).toHaveFocus());
    cleanup();
  };
  try {
    await choose('javascript:alert(1)');
    expect(guardNavigation).not.toHaveBeenCalled();
    await choose('https://example.com/a');
    expect(guardNavigation).toHaveBeenCalledTimes(1);
    expect(assign).not.toHaveBeenCalled();
    guardNavigation.mock.calls[0]?.[0]();
    expect(assign).toHaveBeenCalledWith('https://example.com/a');
  } finally {
    Object.defineProperty(window, 'location', { configurable: true, value: original });
  }
});

function EditingApp() {
  const { guard, dialogProps } = useUnsavedChanges({ dirty: true });
  return (
    <AppShell appName="Sample App" nav={nav} guardNavigation={guard}>
      <Where />
      <textarea aria-label="Entry" defaultValue="Typed text" />
      <UnsavedChangesDialog {...dialogProps} />
    </AppShell>
  );
}

test('with useUnsavedChanges, staying returns focus to the edited field and leaving opens the result (#404)', async () => {
  render(
    <MemoryRouter initialEntries={['/']}>
      <EditingApp />
    </MemoryRouter>,
  );
  const entry = screen.getByRole('textbox', { name: 'Entry' });
  const chooseJournal = () => {
    fireEvent.keyDown(document.body, { key: 'k', ctrlKey: true });
    fireEvent.change(searchBox(), { target: { value: 'journal' } });
    fireEvent.keyDown(searchBox(), { key: 'Enter' });
  };
  entry.focus();
  chooseJournal();
  const keep = await screen.findByRole('button', { name: 'Keep editing' });
  await waitFor(() => expect(keep).toHaveFocus());
  fireEvent.click(keep);
  await waitFor(() => expect(entry).toHaveFocus());
  expect(entry).toHaveValue('Typed text');
  expect(screen.getByTestId('where').textContent).toBe('/');

  chooseJournal();
  fireEvent.click(await screen.findByRole('button', { name: 'Discard' }));
  await waitFor(() => expect(screen.getByTestId('where').textContent).toBe('/journal'));
});

test('the arrow keys keep the highlighted option in view, the pointer does not scroll (#372)', () => {
  // jsdom has no scrollIntoView (#372).
  const scroll = vi.fn<(this: Element, options: unknown) => void>();
  Element.prototype.scrollIntoView = scroll;
  renderShell();
  openSearch();
  fireEvent.change(searchBox(), { target: { value: 'o' } });
  for (const option of screen.getAllByRole('option')) {
    fireEvent.mouseEnter(option);
    fireEvent.mouseMove(option);
  }
  expect(scroll).not.toHaveBeenCalled();
  fireEvent.keyDown(searchBox(), { key: 'ArrowDown' });
  expect(scroll).toHaveBeenCalledExactlyOnceWith({ block: 'nearest' });
  const active = searchBox().getAttribute('aria-activedescendant');
  expect(scroll.mock.contexts[0]?.id).toBe(active);
});
