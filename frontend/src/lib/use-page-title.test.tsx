// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/lib/
import { cleanup, render, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, expect, test } from 'vitest';

import { AppNameContext, formatPageTitle, usePageTitle, useTitleEntry } from './use-page-title';

beforeEach(() => {
  document.title = 'Study Log';
});

afterEach(() => {
  cleanup();
});

const withApp = ({ children }: { children: React.ReactNode }) => (
  <AppNameContext.Provider value="Study Log">{children}</AppNameContext.Provider>
);

test('formats "<title> · <app name>", and the app name alone without a title', () => {
  expect(formatPageTitle('Entries', 'Study Log')).toBe('Entries · Study Log');
  expect(formatPageTitle(undefined, 'Study Log')).toBe('Study Log');
  expect(formatPageTitle('  ', 'Study Log')).toBe('Study Log');
  expect(formatPageTitle('Entries', undefined)).toBe('Entries');
});

test('sets the title while mounted and restores the app name on unmount', () => {
  document.title = 'Loading';
  const { unmount } = renderHook(() => usePageTitle('Entries'), { wrapper: withApp });
  expect(document.title).toBe('Entries · Study Log');
  unmount();
  expect(document.title).toBe('Study Log');
});

test('follows a changed title', () => {
  const { rerender } = renderHook(({ title }) => usePageTitle(title), {
    wrapper: withApp,
    initialProps: { title: 'Entries' },
  });
  rerender({ title: 'Goals' });
  expect(document.title).toBe('Goals · Study Log');
});

test('without an app name the page title stands alone and the old title comes back', () => {
  document.title = 'Before';
  const { unmount } = renderHook(() => usePageTitle('Entries'));
  expect(document.title).toBe('Entries');
  unmount();
  expect(document.title).toBe('Before');
});

test('a page title wins over the menu label whichever mounted first, and the label returns when the page leaves', () => {
  function Shell({ page }: { page: boolean }) {
    useTitleEntry('Journal', 'Study Log', 0);
    return page ? <Page /> : null;
  }
  function Page() {
    usePageTitle('Entry 12');
    return null;
  }
  const { rerender } = render(<Shell page />, { wrapper: withApp });
  expect(document.title).toBe('Entry 12 · Study Log');
  rerender(<Shell page={false} />);
  expect(document.title).toBe('Journal · Study Log');
  rerender(<Shell page />);
  expect(document.title).toBe('Entry 12 · Study Log');
});
