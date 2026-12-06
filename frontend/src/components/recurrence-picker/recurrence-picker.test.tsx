// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/recurrence-picker/
import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { expect, test } from 'vitest';

import {
  describeRecurrence,
  NO_RECURRENCE,
  normalizeRecurrence,
  type Recurrence,
} from './recurrence';
import { RecurrencePicker } from './recurrence-picker';

function Harness({ initial = NO_RECURRENCE }: { initial?: Recurrence }) {
  const [rule, setRule] = useState(initial);
  return (
    <>
      <RecurrencePicker value={rule} onValueChange={setRule} />
      <output data-testid="out">{JSON.stringify(rule)}</output>
    </>
  );
}

const summary = () => document.querySelector('[data-slot="recurrence-summary"]') as HTMLElement;
const out = () => JSON.parse(screen.getByTestId('out').textContent ?? '{}') as Recurrence;

test('describes each kind of rule in words', () => {
  expect(describeRecurrence(NO_RECURRENCE)).toBe('Does not repeat');
  expect(describeRecurrence({ ...NO_RECURRENCE, frequency: 'daily' })).toBe('Every day');
  expect(describeRecurrence({ ...NO_RECURRENCE, frequency: 'daily', interval: 3 })).toBe(
    'Every 3 days',
  );
  expect(
    describeRecurrence({ frequency: 'weekly', interval: 2, weekdays: [3, 1, 0], monthDay: 1 }),
  ).toBe('Every 2 weeks on Mon, Wed, Sun');
  expect(describeRecurrence({ ...NO_RECURRENCE, frequency: 'monthly', monthDay: 15 })).toBe(
    'Every month on day 15',
  );
  expect(describeRecurrence({ ...NO_RECURRENCE, frequency: 'monthly', monthDay: 31 })).toBe(
    'Every month on day 31 (the last day in shorter months)',
  );
});

test('normalizeRecurrence keeps the rule valid', () => {
  const rule = normalizeRecurrence({
    frequency: 'weekly',
    interval: 500,
    weekdays: [],
    monthDay: 99,
  });
  expect(rule).toEqual({ frequency: 'weekly', interval: 99, weekdays: [1], monthDay: 31 });
  expect(normalizeRecurrence({ ...NO_RECURRENCE, interval: Number.NaN }).interval).toBe(1);
});

test('starts as "Does not repeat" with no extra controls', () => {
  render(<Harness />);
  expect(summary()).toHaveTextContent('Does not repeat');
  expect(screen.queryByRole('textbox')).toBeNull();
});

test('choosing Weekly shows the interval and the weekdays, and the sentence follows', () => {
  render(<Harness />);
  fireEvent.click(screen.getByRole('radio', { name: 'Weekly' }));
  expect(out().frequency).toBe('weekly');
  fireEvent.click(screen.getByRole('button', { name: 'Wed' }));
  expect(out().weekdays.sort()).toEqual([1, 3]);
  expect(summary()).toHaveTextContent('Every week on Mon, Wed');
});

test('the last weekday cannot be switched off', () => {
  render(<Harness initial={{ ...NO_RECURRENCE, frequency: 'weekly', weekdays: [2] }} />);
  fireEvent.click(screen.getByRole('button', { name: 'Tue' }));
  expect(out().weekdays).toEqual([2]);
});

test('the interval accepts typing, and a half-typed value does not change the rule', () => {
  render(<Harness initial={{ ...NO_RECURRENCE, frequency: 'daily' }} />);
  const field = screen.getByRole('textbox', { name: 'Repeat every' });
  fireEvent.change(field, { target: { value: '' } });
  expect(out().interval).toBe(1);
  fireEvent.change(field, { target: { value: '4' } });
  expect(out().interval).toBe(4);
  expect(summary()).toHaveTextContent('Every 4 days');
  fireEvent.change(field, { target: { value: '' } });
  fireEvent.blur(field);
  expect(field).toHaveValue('4');
});

test('the buttons step the interval and stop at the limits', () => {
  render(<Harness initial={{ ...NO_RECURRENCE, frequency: 'daily' }} />);
  fireEvent.click(screen.getByRole('button', { name: 'Increase repeat every' }));
  expect(out().interval).toBe(2);
  fireEvent.click(screen.getByRole('button', { name: 'Decrease repeat every' }));
  fireEvent.click(screen.getByRole('button', { name: 'Decrease repeat every' }));
  expect(out().interval).toBe(1);
});

test('Monthly shows a day of the month field', () => {
  render(<Harness initial={{ ...NO_RECURRENCE, frequency: 'monthly' }} />);
  fireEvent.change(screen.getByRole('textbox', { name: 'Day of the month' }), {
    target: { value: '15' },
  });
  expect(out().monthDay).toBe(15);
  expect(summary()).toHaveTextContent('Every month on day 15');
});

test('disabled turns every control off', () => {
  render(
    <RecurrencePicker
      value={{ ...NO_RECURRENCE, frequency: 'weekly' }}
      onValueChange={() => {}}
      disabled
    />,
  );
  expect(screen.getByRole('radio', { name: 'Daily' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Mon' })).toBeDisabled();
});
