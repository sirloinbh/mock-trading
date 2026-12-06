// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/chart/
import { render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';

import { BulletChart, Gauge } from './goal-chart';

test('a bullet chart is a named meter with its value and target spoken', () => {
  render(<BulletChart label="Savings" value={800000} target={1000000} />);
  const meter = screen.getByRole('meter', { name: 'Savings' });
  expect(meter).toHaveAttribute('aria-valuenow', '800000');
  expect(meter).toHaveAttribute('aria-valuemax', '1000000');
  expect(meter).toHaveAttribute('aria-valuetext', '800,000 of 1,000,000');
  expect(screen.getByText('800,000 of 1,000,000')).toBeInTheDocument();
});

test('the bullet target is a marker placed by its share of the scale', () => {
  const { container } = render(<BulletChart label="Savings" value={20} target={75} max={100} />);
  const target = container.querySelector('[data-slot="bullet-target"]') as HTMLElement;
  expect(target.style.left).toBe('75%');
});

test('bands are listed as text and the band of the value is spoken', () => {
  render(
    <BulletChart
      label="Spending"
      value={45}
      max={100}
      bands={[
        { upTo: 40, label: 'Low' },
        { upTo: 70, label: 'Fair' },
        { upTo: 100, label: 'High' },
      ]}
    />,
  );
  expect(screen.getByRole('meter', { name: 'Spending' })).toHaveAttribute(
    'aria-valuetext',
    '45, Fair',
  );
  expect(screen.getByText('High up to 100')).toBeInTheDocument();
});

test('a bullet value outside the scale is clamped for the meter', () => {
  render(<BulletChart label="Budget" value={150} max={100} />);
  expect(screen.getByRole('meter', { name: 'Budget' })).toHaveAttribute('aria-valuenow', '100');
});

test('custom text replaces the spoken and shown text', () => {
  render(<BulletChart label="Savings" value={8} target={10} valueText="8 of 10 months" />);
  expect(screen.getByRole('meter', { name: 'Savings' })).toHaveAttribute(
    'aria-valuetext',
    '8 of 10 months',
  );
});

test('a gauge is a named meter with the value in the middle', () => {
  render(<Gauge label="Goal progress" value={72} format={(n) => `${n}%`} />);
  const meter = screen.getByRole('meter', { name: 'Goal progress' });
  expect(meter).toHaveAttribute('aria-valuenow', '72');
  expect(meter).toHaveAttribute('aria-valuemin', '0');
  expect(meter).toHaveAttribute('aria-valuemax', '100');
  expect(meter).toHaveTextContent('72%');
});

test('a gauge at zero draws no value arc and one past the end is clamped', () => {
  const { container, rerender } = render(<Gauge label="Goal" value={0} />);
  expect(container.querySelectorAll('svg path')).toHaveLength(1);
  rerender(<Gauge label="Goal" value={500} />);
  expect(screen.getByRole('meter', { name: 'Goal' })).toHaveAttribute('aria-valuenow', '100');
  expect(container.querySelectorAll('svg path')).toHaveLength(2);
});

test('a gauge target is a tick and is spoken', () => {
  const { container } = render(<Gauge label="Goal" value={40} target={80} />);
  expect(container.querySelector('[data-slot="gauge-target"]')).not.toBeNull();
  expect(screen.getByRole('meter', { name: 'Goal' })).toHaveAttribute('aria-valuetext', '40 of 80');
});
