// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/settings/
import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';

import { DARK_ONLY } from '../../lib/theme-config';
import { Switch } from '../ui/switch';
import { NotificationSettings } from './notification-settings';
import { SettingsGroup, SettingsRow } from './settings-list';
import { ThemeSwitcher } from './theme-switcher';

afterEach(() => {
  localStorage.clear();
  document.documentElement.classList.remove('light', 'dark');
});

test('a group is a named section with one list item per row', () => {
  render(
    <SettingsGroup title="Display" description="How the app looks">
      <SettingsRow label="Compact lists">
        <span>Off</span>
      </SettingsRow>
      <SettingsRow label="Language" description="Screen text">
        <span>English</span>
      </SettingsRow>
    </SettingsGroup>,
  );
  const group = screen.getByRole('region', { name: 'Display' });
  expect(within(group).getAllByRole('listitem')).toHaveLength(2);
  expect(within(group).getByText('How the app looks')).toBeInTheDocument();
  expect(within(group).getByText('English')).toBeInTheDocument();
});

test('the row label names its control and a click on it reaches the control', () => {
  const change = vi.fn();
  render(
    <SettingsGroup title="Display">
      <SettingsRow label="Compact lists" controlId="compact">
        <Switch id="compact" onCheckedChange={change} />
      </SettingsRow>
    </SettingsGroup>,
  );
  const control = screen.getByRole('switch', { name: 'Compact lists' });
  fireEvent.click(screen.getByText('Compact lists'));
  expect(change).toHaveBeenCalledWith(true);
  expect(control).toBeInTheDocument();
});

test.skipIf(DARK_ONLY)('the theme switcher applies and stores the choice on its own', () => {
  render(<ThemeSwitcher />);
  expect(screen.getByRole('radio', { name: 'System' })).toBeChecked();
  fireEvent.click(screen.getByRole('radio', { name: 'Dark' }));
  expect(document.documentElement).toHaveClass('dark');
  expect(localStorage.getItem('theme')).toBe('dark');
  expect(screen.getByRole('radio', { name: 'Dark' })).toBeChecked();
});

test.skipIf(DARK_ONLY)('a controlled theme switcher only reports the change', () => {
  const change = vi.fn();
  render(<ThemeSwitcher value="light" onValueChange={change} />);
  fireEvent.click(screen.getByRole('radio', { name: 'Dark' }));
  expect(change).toHaveBeenCalledWith('dark');
  expect(document.documentElement).not.toHaveClass('dark');
  expect(screen.getByRole('radio', { name: 'Light' })).toBeChecked();
});

test('the theme switcher is hidden when there is nothing to choose', () => {
  const { container } = render(<ThemeSwitcher choices={['dark']} />);
  expect(container).toBeEmptyDOMElement();
});

const categories = [
  { id: 'briefing', label: 'Morning briefing', description: 'Every day at 07:30', enabled: true },
  { id: 'jobs', label: 'Job matches', enabled: false },
];

test('each category has a switch that reports its change', () => {
  const change = vi.fn();
  render(<NotificationSettings categories={categories} onChange={change} permission="granted" />);
  expect(screen.getByRole('switch', { name: 'Morning briefing' })).toBeChecked();
  fireEvent.click(screen.getByRole('switch', { name: 'Job matches' }));
  expect(change).toHaveBeenCalledWith('jobs', true);
});

test('without permission the switches are off and disabled, with a hint that fits the state', () => {
  const { rerender } = render(
    <NotificationSettings categories={categories} onChange={() => {}} permission="default" />,
  );
  expect(screen.getByRole('switch', { name: 'Morning briefing' })).toBeDisabled();
  expect(screen.getByRole('switch', { name: 'Morning briefing' })).not.toBeChecked();
  expect(screen.getByText(/Turn on push notifications/)).toBeInTheDocument();
  rerender(
    <NotificationSettings categories={categories} onChange={() => {}} permission="denied" />,
  );
  expect(screen.getByText(/blocked in this browser/)).toBeInTheDocument();
});

test('a category that is being saved cannot be flipped again', () => {
  render(
    <NotificationSettings
      categories={categories}
      onChange={() => {}}
      permission="granted"
      pending={['jobs']}
    />,
  );
  expect(screen.getByRole('switch', { name: 'Job matches' })).toBeDisabled();
  expect(screen.getByRole('switch', { name: 'Morning briefing' })).toBeEnabled();
});
