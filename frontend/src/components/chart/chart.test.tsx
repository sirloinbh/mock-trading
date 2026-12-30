// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/chart/
import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, test, vi } from 'vitest';

import { AreaChart, BarChart, ChartBoundary, LineChart, StackedBarChart } from './chart';
import { axisOf, formatValue, niceMax, position, runs, share } from './chart-data';

const data = [
  { label: 'Mon', value: 30 },
  { label: 'Tue', value: 45 },
  { label: 'Wed', value: 0 },
];

test('niceMax rounds up to a round axis top and never returns 0', () => {
  expect(niceMax([])).toBe(1);
  expect(niceMax([0, 0])).toBe(1);
  expect(niceMax([45])).toBe(50);
  expect(niceMax([1200])).toBe(2000);
  expect(niceMax([2.3])).toBe(2.5);
  expect(niceMax([10])).toBe(10);
  expect(niceMax([Number.NaN, 3])).toBe(5);
});

test('share keeps a value inside the axis and ignores bad numbers', () => {
  expect(share(25, 50)).toBe(0.5);
  expect(share(80, 50)).toBe(1);
  expect(share(-5, 50)).toBe(0);
  expect(share(Number.NaN, 50)).toBe(0);
  expect(formatValue(1200.456)).toBe('1,200.46');
});

test('a bar chart is a captioned figure whose values are also a table', () => {
  render(<BarChart title="Minutes per day" valueLabel="Minutes" data={data} />);
  const figure = screen.getByRole('figure', { name: 'Minutes per day' });
  const table = within(figure).getByRole('table', { name: 'Minutes per day' });
  expect(within(table).getByRole('columnheader', { name: 'Minutes' })).toBeInTheDocument();
  expect(within(table).getAllByRole('row')).toHaveLength(4);
  expect(within(table).getByRole('cell', { name: '45' })).toBeInTheDocument();
  // The drawn part is hidden from screen readers, so values are not read twice.
  expect(figure.querySelector('[aria-hidden="true"]')).not.toBeNull();
});

test('bars are scaled to the round axis top, using theme colors', () => {
  const { container } = render(<BarChart title="Minutes" data={data} />);
  const bars = container.querySelectorAll<HTMLElement>('.bg-primary');
  expect(bars).toHaveLength(3);
  // 45 of 50 fills 90% of the plot, 0 fills nothing.
  expect(bars[1]?.style.height).toBe('90%');
  expect(bars[2]?.style.height).toBe('0%');
});

test('a line chart puts a marker on every point, centred in its column', () => {
  const { container } = render(<LineChart title="Weight" data={data} />);
  expect(container.querySelectorAll('.bg-primary.rounded-full')).toHaveLength(3);
  expect(container.querySelector('svg path')).toHaveAttribute(
    'd',
    'M16.666666666666664,40 L50,10 L83.33333333333334,100',
  );
  expect(screen.getAllByText('Mon').length).toBeGreaterThan(0);
  expect(screen.getAllByText('Wed').length).toBeGreaterThan(0);
});

test('a gap breaks the line and has no marker', () => {
  const gap = [
    { label: 'Mon', value: 10 },
    { label: 'Tue', value: null },
    { label: 'Wed', value: 20 },
    { label: 'Thu', value: 30 },
  ];
  const { container } = render(<LineChart title="Weight" data={gap} />);
  // Mon alone (one M), Wed to Thu (M and L).
  const d = [...container.querySelectorAll('svg path')].map((p) => p.getAttribute('d'));
  expect(d).toHaveLength(2);
  expect(d[1]).toMatch(/^M[^L]+ L[^L]+$/);
  expect(container.querySelectorAll('.bg-primary.rounded-full')).toHaveLength(3);
  expect(screen.getByRole('table', { name: 'Weight' })).toHaveTextContent('—');
});

test('a fixed axis is used exactly, including a bottom end above zero', () => {
  render(
    <LineChart
      title="Heart rate"
      min={60}
      max={100}
      format={(v) => v + ' bpm'}
      data={[{ label: 'Mon', value: 80 }]}
    />,
  );
  expect(screen.getByText('100 bpm')).toBeInTheDocument();
  expect(screen.getByText('80 bpm', { selector: 'span' })).toBeInTheDocument();
  expect(screen.getByText('60 bpm')).toBeInTheDocument();
});

test('a range band covers its part of the axis and carries its label', () => {
  const { container } = render(
    <LineChart
      title="Hb"
      min={0}
      max={20}
      band={{ from: 5, to: 15, label: 'Normal' }}
      data={data}
    />,
  );
  const band = container.querySelector<HTMLElement>('[data-slot="chart-band"]');
  expect(band?.style.bottom).toBe('25%');
  expect(band?.style.height).toBe('50%');
  expect(band).toHaveTextContent('Normal');
});

test('a status colours the mark and its note reaches the table', () => {
  const points = [
    { label: 'Mon', value: 5 },
    { label: 'Tue', value: 50, status: 'destructive' as const, note: 'Above range' },
  ];
  const { container } = render(<BarChart title="Hb" data={points} />);
  expect(container.querySelectorAll('.bg-destructive')).toHaveLength(1);
  expect(screen.getByRole('cell', { name: '50 (Above range)' })).toBeInTheDocument();
});

const two = [
  {
    name: 'Income',
    data: [
      { label: 'Jan', value: 30 },
      { label: 'Feb', value: 40 },
    ],
  },
  {
    name: 'Expense',
    data: [
      { label: 'Jan', value: 10 },
      { label: 'Feb', value: 20 },
    ],
  },
];

test('several series get a legend, one table column each and a bar each', () => {
  const { container } = render(<BarChart title="Money" series={two} />);
  expect(
    within(container.querySelector('[data-slot="chart-legend"]') as HTMLElement).getAllByRole(
      'listitem',
    ),
  ).toHaveLength(2);
  const table = screen.getByRole('table', { name: 'Money' });
  expect(within(table).getByRole('columnheader', { name: 'Expense' })).toBeInTheDocument();
  expect(container.querySelectorAll('.bg-primary')).toHaveLength(3); // two bars plus the legend swatch
  expect(container.querySelectorAll('.bg-success')).toHaveLength(3);
});

test('a stacked bar piles the series and sizes the axis to the totals', () => {
  const { container } = render(<StackedBarChart title="Money" series={two} />);
  // Totals 40 and 60 give an axis top of 100: Feb is 40 + 20 = 40% and 20%.
  const feb = container.querySelectorAll<HTMLElement>(
    '[data-slot="stacked-bar-chart"] .flex-col-reverse',
  )[1];
  expect([...(feb?.children ?? [])].map((c) => (c as HTMLElement).style.height)).toEqual([
    '40%',
    '20%',
  ]);
});

test('an area chart fills under the line', () => {
  const { container } = render(<AreaChart title="Net worth" data={data} />);
  expect(container.querySelectorAll('svg path')).toHaveLength(2);
  expect(container.querySelector('svg path')).toHaveClass('fill-primary/20');
});

test('the pointer shows a tooltip with every series and the total of a stack', () => {
  const { container } = render(<StackedBarChart title="Money" series={two} />);
  expect(container.querySelector('[data-slot="chart-tooltip"]')).toBeNull();
  const hits = container.querySelectorAll('[data-slot="chart-hit"]');
  fireEvent.pointerEnter(hits[1] ?? container);
  const tip = container.querySelector('[data-slot="chart-tooltip"]') as HTMLElement;
  expect(tip).toHaveTextContent('Feb');
  expect(tip).toHaveTextContent('Income: 40');
  expect(tip).toHaveTextContent('Expense: 20');
  expect(tip).toHaveTextContent('Total: 60');
  fireEvent.pointerLeave(tip.parentElement as HTMLElement);
  expect(container.querySelector('[data-slot="chart-tooltip"]')).toBeNull();
});

test('showTable keeps the table visible in a disclosure', () => {
  const { container } = render(<BarChart title="Money" series={two} showTable />);
  expect(container.querySelector('details table')).not.toHaveClass('sr-only');
});

test('an empty chart says so instead of drawing', () => {
  render(<LineChart title="Weight" data={[]} />);
  expect(screen.getByText('No data to show.')).toBeInTheDocument();
  expect(screen.queryByRole('table')).toBeNull();
});

test('no chart text is smaller than the 12px type scale', () => {
  const { container } = render(<BarChart title="Minutes" data={data} />);
  expect(container.innerHTML).not.toMatch(/text-\[\d+px\]|font-size/);
});

function Broken(): never {
  throw new Error('chart module failed');
}

test('a chart that throws shows a message, the table and a retry', () => {
  const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
  let fail = true;
  function Maybe() {
    if (fail) return <Broken />;
    return <p>Chart is back</p>;
  }
  render(
    <ChartBoundary title="Minutes per day" data={data}>
      <Maybe />
    </ChartBoundary>,
  );
  expect(screen.getByRole('alert')).toHaveTextContent('The chart could not be drawn.');
  expect(screen.getByRole('table', { name: 'Minutes per day' })).toBeInTheDocument();
  fail = false;
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(screen.getByText('Chart is back')).toBeInTheDocument();
  spy.mockRestore();
});

test('without data the boundary shows only the message and the retry', () => {
  const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
  render(
    <ChartBoundary>
      <Broken />
    </ChartBoundary>,
  );
  expect(screen.getByRole('alert')).toHaveTextContent('The chart could not be drawn.');
  expect(screen.queryByRole('table')).toBeNull();
  spy.mockRestore();
});

test('axisOf and position handle default, fixed and degenerate axes', () => {
  expect(axisOf([30, 45])).toEqual({ lo: 0, hi: 50 });
  expect(axisOf([-5, 45])).toEqual({ lo: -5, hi: 50 });
  expect(axisOf([30, 45], { min: 20, max: 60 })).toEqual({ lo: 20, hi: 60 });
  expect(axisOf([], { min: 5, max: 5 })).toEqual({ lo: 5, hi: 6 });
  expect(position(40, { lo: 20, hi: 60 })).toBe(0.5);
  expect(position(10, { lo: 20, hi: 60 })).toBe(0);
});

test('runs splits at gaps', () => {
  expect(runs([1, null, 2, 3, null])).toEqual([[0], [2, 3]]);
  expect(runs([null, null])).toEqual([]);
});

test('with many points every nth label has the width of n columns, and all values stay in the table (#357)', () => {
  const many = Array.from({ length: 84 }, (_, i) => ({ label: `D${i + 1}`, value: i }));
  const { container } = render(<BarChart title="Daily" data={many} />);
  const labels = [...container.querySelectorAll<HTMLElement>('span.truncate')].filter((el) =>
    /^D\d+$/.test(el.textContent),
  );
  expect(labels.map((el) => el.textContent)).toEqual([
    'D1',
    'D12',
    'D23',
    'D34',
    'D45',
    'D56',
    'D67',
  ]);
  expect(labels[0]?.style.flexGrow).toBe('11');
  expect(container.querySelectorAll('[data-slot="chart-bar"]')).toHaveLength(84);
  expect(screen.getAllByRole('rowheader')).toHaveLength(84);
});
