// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/layout/
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, expect, test, vi } from 'vitest';

import type * as Apps from '../../lib/apps';
import { AppShell } from './app-shell';

// Under md the app switcher and the theme choice are in the menu sheet (#389). Both depend on the app's config, so it is
// fixed here; that the bar fits a phone is checked in a browser (showcase/tests/top-bar.pw.ts).
vi.mock('../../lib/apps', async (original) => ({
  ...(await original<typeof Apps>()),
  CURRENT_APP: 'one',
  APPS: [
    { name: 'one', label: 'App one', href: 'https://one.example.test/' },
    { name: 'two', label: 'App two', href: 'https://two.example.test/' },
  ],
}));
vi.mock('../../lib/theme-config', () => ({ DARK_ONLY: false }));

function renderShell(navigation?: 'sidebar' | 'adaptive' | 'bottom-tabs') {
  render(
    <MemoryRouter initialEntries={['/']}>
      <AppShell appName="Sample App" nav={[{ to: '/', label: 'Overview' }]} navigation={navigation}>
        <h1>Page</h1>
      </AppShell>
    </MemoryRouter>,
  );
}

afterEach(() => {
  document.documentElement.className = '';
  localStorage.clear();
});

test('the menu sheet lists the apps, marks the current one, and has the theme choice', () => {
  renderShell();
  fireEvent.click(screen.getByRole('button', { name: 'Open menu' }));
  const sheet = within(screen.getByRole('dialog', { name: 'Sample App' }));
  const apps = within(sheet.getByRole('navigation', { name: 'Apps' }));
  expect(apps.getByRole('link', { name: 'App one' })).toHaveAttribute('aria-current', 'page');
  expect(apps.getByRole('link', { name: 'App two' })).toHaveAttribute('href', 'https://two.example.test/');
  expect(sheet.getByRole('radiogroup', { name: 'Theme' })).toBeInTheDocument();
});

test('a theme picked in the sheet applies, is remembered, and shows on the theme button of the bar', async () => {
  renderShell();
  fireEvent.click(screen.getByRole('button', { name: 'Open menu' }));
  fireEvent.click(screen.getByRole('radio', { name: 'Dark' }));
  expect(document.documentElement).toHaveClass('dark');
  expect(localStorage.getItem('theme')).toBe('dark');
  fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
  await waitFor(() => expect(screen.getByRole('button', { name: 'Theme: Dark' })).toBeInTheDocument());
});

test('from md the bar shows the switcher and the theme menu; under md they are hidden', () => {
  renderShell();
  for (const name of ['Switch app', 'Theme: System']) {
    expect(screen.getByRole('button', { name }).parentElement).toHaveClass('hidden', 'md:flex');
  }
  expect(screen.queryByRole('button', { name: 'Apps and theme' })).toBeNull();
});

test.each(['adaptive', 'bottom-tabs'] as const)(
  'with %s navigation a phone button opens the same sheet and gets focus back',
  async (navigation) => {
    renderShell(navigation);
    const button = screen.getByRole('button', { name: 'Apps and theme' });
    expect(button).toHaveClass('md:hidden');
    fireEvent.click(button);
    const sheet = screen.getByRole('dialog', { name: 'Sample App' });
    expect(within(sheet).getByRole('navigation', { name: 'Apps' })).toBeInTheDocument();
    fireEvent.keyDown(sheet, { key: 'Escape' });
    await waitFor(() => expect(button).toHaveFocus());
  },
);
