// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/chart/
import { render, screen, within } from '@testing-library/react';
import { expect, test } from 'vitest';

import { largestRemainder, sliceShares } from './chart-data';
import { DonutChart, WaffleChart } from './share-chart';

const spending = [
  { label: 'Food', value: 420 },
  { label: 'Rent', value: 500 },
  { label: 'Fun', value: 80 },
  { label: 'Empty', value: 0 },
  { label: 'Gap', value: null },
];

test('slices sort by size, drop empty values and add up to 100 percent', () => {
  const slices = sliceShares(spending);
  expect(slices.map((s) => s.label)).toEqual(['Rent', 'Food', 'Fun']);
  expect(slices.map((s) => s.percent)).toEqual([50, 42, 8]);
  expect(
    sliceShares([
      { label: 'A', value: 1 },
      { label: 'B', value: 1 },
      { label: 'C', value: 1 },
    ]).reduce((n, s) => n + s.percent, 0),
  ).toBe(100);
});

test('more slices than the limit merge into Other', () => {
  const many = ['A', 'B', 'C', 'D', 'E', 'F', 'G'].map((label, i) => ({ label, value: 10 - i }));
  const slices = sliceShares(many, 5);
  expect(slices).toHaveLength(5);
  expect(slices[4]).toMatchObject({ label: 'Other', value: 6 + 5 + 4 });
  expect(largestRemainder([1, 1, 1], 3, 100)).toEqual([34, 33, 33]);
  expect(largestRemainder([1], 0, 100)).toEqual([0]);
});

test('the donut is a named figure; every slice is listed with its value and percent', () => {
  const { container } = render(<DonutChart title="Spending" data={spending} />);
  const figure = screen.getByRole('figure', { name: 'Spending' });
  const items = within(figure).getAllByRole('listitem');
  expect(items.map((li) => li.textContent)).toEqual([
    'Rent500 (50%)',
    'Food420 (42%)',
    'Fun80 (8%)',
  ]);
  // The drawing is hidden from screen readers; the total is in the middle.
  expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
  expect(container.querySelectorAll('circle[data-slice]')).toHaveLength(3);
  expect(figure).toHaveTextContent('1,000');
});

test('the waffle draws 100 squares split by percent', () => {
  const { container } = render(
    <WaffleChart title="Time" data={spending} format={(n) => `${n} min`} />,
  );
  expect(container.querySelectorAll('span[data-slice]')).toHaveLength(100);
  expect(container.querySelectorAll('span[data-slice="Rent"]')).toHaveLength(50);
  expect(container.querySelectorAll('span[data-slice="Fun"]')).toHaveLength(8);
  expect(screen.getAllByRole('listitem')[0]).toHaveTextContent('500 min (50%)');
});

test('with no usable values both charts say so instead of drawing', () => {
  render(<DonutChart title="Empty donut" data={[{ label: 'A', value: 0 }]} />);
  render(<WaffleChart title="Empty waffle" data={[]} />);
  expect(screen.getAllByText('No data to show.')).toHaveLength(2);
});
