// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/ui/
import { fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { expect, test } from 'vitest';

import { MonthField } from './month-field';

function Harness({ initial = '', min, max, required }: { initial?: string; min?: string; max?: string; required?: boolean }) {
  const [value, setValue] = useState(initial);
  return <MonthField label="Month" value={value} onValueChange={setValue} today="2026-12-04" min={min} max={max} required={required} />;
}

const open = () => fireEvent.click(screen.getByRole('button', { name: 'Pick month from a list of months' }));

test('typing writes the value as is', () => {
  render(<Harness />);
  fireEvent.change(screen.getByLabelText('Month'), { target: { value: '2026-1' } });
  expect(screen.getByLabelText('Month')).toHaveValue('2026-1');
});

test('the popover opens on the year of the value and picking a month fills it and closes', () => {
  render(<Harness initial="2025-03" />);
  open();
  expect(screen.getByRole('group', { name: 'Months of 2025' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'March' })).toHaveAttribute('aria-pressed', 'true');
  fireEvent.click(screen.getByRole('button', { name: 'July' }));
  expect(screen.getByLabelText('Month')).toHaveValue('2025-07');
  expect(screen.queryByRole('group', { name: /Months of/ })).toBeNull();
});

test('without a value it opens on the year of today and marks this month', () => {
  render(<Harness />);
  open();
  expect(screen.getByRole('group', { name: 'Months of 2026' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'December' })).toHaveAttribute('aria-current', 'date');
});

test('the year buttons move the year', () => {
  render(<Harness initial="2026-05" />);
  open();
  fireEvent.click(screen.getByRole('button', { name: 'Previous year' }));
  expect(screen.getByRole('group', { name: 'Months of 2025' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Next year' }));
  fireEvent.click(screen.getByRole('button', { name: 'Next year' }));
  expect(screen.getByRole('group', { name: 'Months of 2027' })).toBeInTheDocument();
});

test('months and years outside min and max are disabled', () => {
  render(<Harness initial="2026-05" min="2026-03" max="2026-09" />);
  open();
  const months = screen.getByRole('group', { name: 'Months of 2026' });
  expect(within(months).getByRole('button', { name: 'February' })).toBeDisabled();
  expect(within(months).getByRole('button', { name: 'March' })).toBeEnabled();
  expect(within(months).getByRole('button', { name: 'October' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Previous year' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Next year' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'This month' })).toBeDisabled();
});

test('This month and Clear work, and Clear is hidden when required', () => {
  const { unmount } = render(<Harness initial="2026-05" />);
  open();
  fireEvent.click(screen.getByRole('button', { name: 'This month' }));
  expect(screen.getByLabelText('Month')).toHaveValue('2026-12');
  open();
  fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
  expect(screen.getByLabelText('Month')).toHaveValue('');
  unmount();
  render(<Harness required />);
  open();
  expect(screen.queryByRole('button', { name: 'Clear' })).toBeNull();
});

test('a range that ended years ago opens on its last year, and the years can be walked (#359)', () => {
  render(<Harness min="2020-04" max="2023-10" />);
  open();
  expect(screen.getByRole('group', { name: 'Months of 2023' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Next year' })).toBeDisabled();
  for (let i = 0; i < 3; i += 1) fireEvent.click(screen.getByRole('button', { name: 'Previous year' }));
  expect(screen.getByRole('button', { name: 'Previous year' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Next year' })).toBeEnabled();
  fireEvent.click(screen.getByRole('button', { name: 'May' }));
  expect(screen.getByLabelText('Month')).toHaveValue('2020-05');
});

test('a range that starts years ahead opens on its first year, also from a value outside it (#359)', () => {
  render(<Harness initial="2025-01" min="2030-02" />);
  open();
  expect(screen.getByRole('group', { name: 'Months of 2030' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Previous year' })).toBeDisabled();
});
