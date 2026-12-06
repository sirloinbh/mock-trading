// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/layout/
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { expect, test } from 'vitest';

import { DayLogIcon, HomeIcon } from '../../lib/icons';
import type { NavItem } from './nav-item';
import { NavigationRail } from './navigation-rail';

const items: NavItem[] = [
  { to: '/', label: 'Overview', icon: HomeIcon },
  { to: '/journal', label: 'Journal', icon: DayLogIcon },
];

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <NavigationRail label="Main menu" items={items} />
    </MemoryRouter>,
  );
}

test('it is a named navigation landmark with one link per place, and marks the current page', () => {
  renderAt('/journal');
  const rail = screen.getByRole('navigation', { name: 'Main menu' });
  expect(within(rail).getAllByRole('link').map((link) => link.textContent)).toEqual(['Overview', 'Journal']);
  expect(within(rail).getByRole('link', { name: 'Journal' })).toHaveAttribute('aria-current', 'page');
  expect(within(rail).getByRole('link', { name: 'Overview' })).not.toHaveAttribute('aria-current');
});

test('the icons are decorative and every item is at least 56px tall', () => {
  const { container } = renderAt('/');
  expect(container.querySelectorAll('svg[aria-hidden="true"]')).toHaveLength(2);
  expect(screen.getByRole('link', { name: 'Overview' }).className).toContain('min-h-14');
});
