// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/ui/
import { fireEvent, render, screen } from '@testing-library/react';
import { expect, test, vi } from 'vitest';

import { QuickDateChips } from './quick-date-chips';

test('the chips are a named group and a chip passes its range', () => {
  const onPick = vi.fn();
  render(<QuickDateChips today="2026-12-04" onPick={onPick} />);
  expect(screen.getByRole('group', { name: 'Quick dates' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Last 7 days' }));
  expect(onPick).toHaveBeenCalledWith({ from: '2026-11-28', to: '2026-12-04' }, 'last-7-days');
});

test('the chip that equals the value is pressed', () => {
  render(<QuickDateChips today="2026-12-04" value={{ from: '2026-12-03', to: '2026-12-03' }} onPick={() => {}} />);
  expect(screen.getByRole('button', { name: 'Yesterday' })).toHaveAttribute('aria-pressed', 'true');
  expect(screen.getByRole('button', { name: 'Today' })).toHaveAttribute('aria-pressed', 'false');
});

test('a chip outside min and max is disabled, and presets can be chosen', () => {
  render(<QuickDateChips today="2026-12-04" min="2026-12-01" presets={['today', 'last-month']} onPick={() => {}} />);
  expect(screen.getAllByRole('button')).toHaveLength(2);
  expect(screen.getByRole('button', { name: 'Last month' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Today' })).toBeEnabled();
});
