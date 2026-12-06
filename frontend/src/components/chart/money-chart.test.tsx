// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/chart/
import { render, screen, within } from '@testing-library/react';
import { expect, test } from 'vitest';

import { waterfallBars } from './chart-data';
import { CandlestickChart, WaterfallChart } from './money-chart';

const steps = [
  { label: 'Start', value: 1000, total: true },
  { label: 'Salary', value: 500 },
  { label: 'Rent', value: -700 },
  { label: 'End', value: 800, total: true },
];

test('waterfall bars run from the previous sum to the new one; a total stands on zero', () => {
  expect(waterfallBars(steps)).toEqual([
    { label: 'Start', from: 0, to: 1000, change: 1000, total: true },
    { label: 'Salary', from: 1000, to: 1500, change: 500, total: false },
    { label: 'Rent', from: 1500, to: 800, change: -700, total: false },
    { label: 'End', from: 0, to: 800, change: 800, total: true },
  ]);
});

test('the waterfall is a named figure with a table of change and running total, and signs on the steps', () => {
  const { container } = render(<WaterfallChart title="Month cash" steps={steps} />);
  const figure = screen.getByRole('figure', { name: 'Month cash' });
  const table = within(figure).getByRole('table', { name: 'Month cash' });
  const rows = within(table)
    .getAllByRole('row')
    .map((r) => r.textContent);
  expect(rows).toEqual([
    'StepChangeRunning total',
    'StartTotal1,000',
    'Salary+5001,500',
    'Rent-700800',
    'EndTotal800',
  ]);
  // The drawing is hidden; a step shows its sign, so colour is not the only signal.
  expect(container.querySelector('[data-step="Rent"]')).toHaveTextContent('-700');
  expect(container.querySelector('[data-step="Salary"]')).toHaveTextContent('+500');
  expect(container.querySelector('[aria-hidden="true"]')).not.toBeNull();
});

const candles = [
  { label: 'Mon', open: 100, high: 110, low: 95, close: 108 },
  { label: 'Tue', open: 108, high: 109, low: 90, close: 92 },
  { label: 'Bad', open: 1, high: 0, low: 5, close: 2 },
];

test('a candle that closed up is marked up and one that closed down is marked down; bad rows are left out', () => {
  const { container } = render(<CandlestickChart title="Price" data={candles} />);
  expect(container.querySelector('[data-candle="Mon"]')).toHaveAttribute('data-direction', 'up');
  expect(container.querySelector('[data-candle="Tue"]')).toHaveAttribute('data-direction', 'down');
  expect(container.querySelector('[data-candle="Bad"]')).toBeNull();
  const table = screen.getByRole('table', { name: 'Price' });
  expect(
    within(table)
      .getAllByRole('row')
      .map((r) => r.textContent),
  ).toEqual(['PeriodOpenHighLowClose', 'Mon10011095108', 'Tue1081099092']);
});

test('with no usable data both charts say so', () => {
  render(<WaterfallChart title="Empty flow" steps={[]} />);
  render(<CandlestickChart title="Empty price" data={[]} />);
  expect(screen.getAllByText('No data to show.')).toHaveLength(2);
});
