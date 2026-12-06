// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/kpi-card/
import { render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';

import { KpiCard } from './kpi-card';
import { Sparkline } from './sparkline';
import { sparklinePoints } from './sparkline-points';

test('sparklinePoints scales the series into the box and ignores bad numbers', () => {
  const points = sparklinePoints([1, Number.NaN, 3, 2]);
  expect(points).toHaveLength(3);
  expect(points[0]?.x).toBe(2);
  expect(points[2]?.x).toBe(98);
  // The highest value is at the top, the lowest at the bottom.
  expect(points[1]?.y).toBeLessThan(points[0]?.y ?? Number.NEGATIVE_INFINITY);
  expect(points[1]?.y).toBeLessThan(points[2]?.y ?? Number.NEGATIVE_INFINITY);
  expect(sparklinePoints([])).toEqual([]);
  expect(sparklinePoints([5, 5, 5]).every((point) => point.y === 14)).toBe(true);
  expect(sparklinePoints([7])).toEqual([{ x: 50, y: 14 }]);
});

test('a sparkline with a label is an image with that name; without one it is hidden', () => {
  const { rerender } = render(<Sparkline values={[1, 2, 3]} label="Last 7 days: up" />);
  expect(screen.getByRole('img', { name: 'Last 7 days: up' })).toBeInTheDocument();
  rerender(<Sparkline values={[1, 2, 3]} />);
  expect(screen.queryByRole('img')).toBeNull();
  expect(document.querySelector('[data-slot="sparkline"]')).toHaveAttribute('aria-hidden', 'true');
});

test('a sparkline with no values renders nothing', () => {
  const { container } = render(<Sparkline values={[]} />);
  expect(container).toBeEmptyDOMElement();
});

test('the card shows label, value, unit, change with its direction in words, line and note', () => {
  render(
    <KpiCard
      label="Weight"
      value="72.4"
      unit="kg"
      change={{ text: '0.6 kg vs last week', direction: 'down', tone: 'good' }}
      trend={[73, 72.8, 72.6, 72.4]}
      trendLabel="Last 4 weeks"
      foot="Goal 70 kg"
    />,
  );
  expect(screen.getByText('Weight')).toBeInTheDocument();
  expect(screen.getByText('72.4')).toBeInTheDocument();
  expect(screen.getByText('kg')).toBeInTheDocument();
  const change = document.querySelector('[data-slot="kpi-change"]')!;
  expect(change).toHaveTextContent('Down: 0.6 kg vs last week');
  expect(change.className).toContain('text-success');
  expect(screen.getByRole('img', { name: 'Last 4 weeks' })).toBeInTheDocument();
  expect(screen.getByText('Goal 70 kg')).toBeInTheDocument();
});

test('change and trend are optional, and the default tone is neutral', () => {
  const { rerender } = render(<KpiCard label="Entries" value="12" />);
  expect(document.querySelector('[data-slot="kpi-change"]')).toBeNull();
  expect(document.querySelector('[data-slot="sparkline"]')).toBeNull();
  rerender(<KpiCard label="Entries" value="12" change={{ text: 'same', direction: 'flat' }} />);
  expect(document.querySelector('[data-slot="kpi-change"]')!.className).toContain(
    'text-muted-foreground',
  );
  expect(document.querySelector('[data-slot="kpi-change"]')).toHaveTextContent('No change: same');
});
