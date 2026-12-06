// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/layout/
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { expect, test, vi } from 'vitest';

import { DayLogIcon, HomeIcon, MoreIcon } from '../../lib/icons';
import { BottomTabBar } from './bottom-tab-bar';
import type { NavItem } from './nav-item';

const items: NavItem[] = [
  { to: '/', label: 'Overview', icon: HomeIcon },
  { to: '/journal', label: 'Journal', icon: DayLogIcon },
  { to: '/week', label: 'Week' },
];

function renderAt(path: string, props: Partial<Parameters<typeof BottomTabBar>[0]> = {}) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <BottomTabBar label="Main menu" items={items} {...props} />
    </MemoryRouter>,
  );
}

test('it is a named navigation landmark with one link per place, and marks the current page', () => {
  renderAt('/journal');
  const bar = screen.getByRole('navigation', { name: 'Main menu' });
  expect(within(bar).getAllByRole('link').map((link) => link.textContent)).toEqual(['Overview', 'Journal', 'Week']);
  expect(within(bar).getByRole('link', { name: 'Journal' })).toHaveAttribute('aria-current', 'page');
  expect(within(bar).getByRole('link', { name: 'Overview' })).not.toHaveAttribute('aria-current');
});

test('the home tab is current only on the exact path, and activePaths keep an area current', () => {
  renderAt('/journal/2026-12-01');
  expect(screen.getByRole('link', { name: 'Overview' })).not.toHaveAttribute('aria-current');
  renderAt('/journal/2026-12-01', { items: [{ to: '/entries', label: 'Entries', activePaths: ['/journal'] }] });
  expect(screen.getByRole('link', { name: 'Entries' })).toHaveAttribute('aria-current', 'page');
});

test('with more than 5 places it shows 4 and a More tab that calls onClick', () => {
  const many: NavItem[] = Array.from({ length: 7 }, (_, i) => ({ to: `/p${i}`, label: `Page ${i}` }));
  const onClick = vi.fn();
  renderAt('/', { items: many, more: { onClick, icon: MoreIcon } });
  expect(screen.getAllByRole('link')).toHaveLength(4);
  fireEvent.click(screen.getByRole('button', { name: 'More' }));
  expect(onClick).toHaveBeenCalledOnce();
});

test('5 places fit without a More tab', () => {
  const five: NavItem[] = Array.from({ length: 5 }, (_, i) => ({ to: `/p${i}`, label: `Page ${i}` }));
  renderAt('/', { items: five, more: { onClick: () => undefined } });
  expect(screen.getAllByRole('link')).toHaveLength(5);
  expect(screen.queryByRole('button', { name: 'More' })).toBeNull();
});

test('the tabs are at least 56px tall and keep the bottom safe area', () => {
  renderAt('/');
  expect(screen.getByRole('link', { name: 'Journal' }).className).toContain('min-h-14');
  expect(screen.getByRole('navigation').parentElement?.className).toContain('pb-[env(safe-area-inset-bottom)]');
});
