// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/ui/
import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { expect, test } from 'vitest';

import { DateRangeField } from './date-range-field';

function Harness({ initial = { from: '', to: '' }, presets }: { initial?: { from: string; to: string }; presets?: boolean }) {
  const [value, setValue] = useState(initial);
  return (
    <>
      <DateRangeField label="Period" value={value} onValueChange={setValue} today="2026-12-04" presets={presets} />
      <output data-testid="value">{`${value.from}|${value.to}`}</output>
    </>
  );
}

test('it is a group named after the period with two date fields', () => {
  render(<Harness />);
  expect(screen.getByRole('group', { name: 'Period' })).toBeInTheDocument();
  expect(screen.getByLabelText('Start date')).toBeInTheDocument();
  expect(screen.getByLabelText('End date')).toBeInTheDocument();
});

test('typing fills each end', () => {
  render(<Harness />);
  fireEvent.change(screen.getByLabelText('Start date'), { target: { value: '2026-11-01' } });
  fireEvent.change(screen.getByLabelText('End date'), { target: { value: '2026-11-30' } });
  expect(screen.getByTestId('value')).toHaveTextContent('2026-11-01|2026-11-30');
  expect(screen.queryByRole('alert')).toBeNull();
});

test('an end before the start is named in words and marks the end field', () => {
  render(<Harness initial={{ from: '2026-11-10', to: '2026-11-05' }} />);
  expect(screen.getByRole('alert')).toHaveTextContent('The end date is before the start date');
  const end = screen.getByLabelText('End date');
  expect(end).toHaveAttribute('aria-invalid', 'true');
  expect(end).toHaveAttribute('aria-describedby', screen.getByRole('alert').id);
  expect(screen.getByLabelText('Start date')).not.toHaveAttribute('aria-invalid');
});

test('quick chips fill both ends', () => {
  render(<Harness presets />);
  fireEvent.click(screen.getByRole('button', { name: 'Last month' }));
  expect(screen.getByTestId('value')).toHaveTextContent('2026-11-01|2026-11-30');
  expect(screen.getByLabelText('Start date')).toHaveValue('2026-11-01');
});

test('the calendar of the end date stops before the start date', () => {
  render(<Harness initial={{ from: '2026-12-10', to: '' }} />);
  fireEvent.click(screen.getByRole('button', { name: /Pick end date/ }));
  expect(screen.getByRole('button', { name: /December 9, 2026/ })).toBeDisabled();
  expect(screen.getByRole('button', { name: /December 10, 2026/ })).toBeEnabled();
});
