// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/chart/
import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { expect, test, vi } from 'vitest';

import { BrushChart } from './brush-chart';
import { type BrushRange, brushTotals } from './chart-data';

const data = [
  { label: 'Mon', value: 10 },
  { label: 'Tue', value: 20 },
  { label: 'Wed', value: 30 },
  { label: 'Thu', value: null },
];

test('totals count and add the bars inside the range; no range means all of them', () => {
  expect(brushTotals(data, null)).toEqual({ count: 4, sum: 60 });
  expect(brushTotals(data, { start: 1, end: 2 })).toEqual({ count: 2, sum: 50 });
});

function Linked({ onRange }: { onRange?: (r: BrushRange | null) => void }) {
  const [range, setRange] = useState<BrushRange | null>(null);
  return (
    <BrushChart
      title="Spending"
      data={data}
      range={range}
      onRangeChange={(r) => {
        setRange(r);
        onRange?.(r);
      }}
    />
  );
}

test('every bar is a button; a click picks one bar and the status line says what is selected', () => {
  render(<Linked />);
  expect(screen.getByRole('status')).toHaveTextContent('All 4 bars, total 60');
  const tue = screen.getByRole('button', { name: 'Tue: 20' });
  fireEvent.pointerDown(tue);
  expect(tue).toHaveAttribute('aria-pressed', 'true');
  expect(screen.getByRole('status')).toHaveTextContent('Tue to Tue: 1 bar, total 20');
});

test('dragging across bars narrows the range, and Clear ends it', () => {
  const onRange = vi.fn();
  render(<Linked onRange={onRange} />);
  fireEvent.pointerDown(screen.getByRole('button', { name: 'Mon: 10' }));
  fireEvent.pointerEnter(screen.getByRole('button', { name: 'Tue: 20' }));
  fireEvent.pointerEnter(screen.getByRole('button', { name: 'Wed: 30' }));
  fireEvent.pointerUp(screen.getByRole('figure', { name: 'Spending' }));
  fireEvent.pointerEnter(screen.getByRole('button', { name: 'Thu: no value' }));
  expect(onRange).toHaveBeenLastCalledWith({ start: 0, end: 2 });
  expect(screen.getByRole('status')).toHaveTextContent('Mon to Wed: 3 bars, total 60');
  fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
  expect(onRange).toHaveBeenLastCalledWith(null);
  expect(screen.queryByRole('button', { name: 'Clear' })).toBeNull();
});

test('the keyboard extends with Shift and an arrow, moves focus with a bare arrow, and Escape clears', () => {
  render(<Linked />);
  const mon = screen.getByRole('button', { name: 'Mon: 10' });
  mon.focus();
  fireEvent.keyDown(mon, { key: 'ArrowRight', shiftKey: true });
  expect(screen.getByRole('button', { name: 'Tue: 20' })).toHaveFocus();
  expect(screen.getByRole('status')).toHaveTextContent('Mon to Tue: 2 bars, total 30');
  fireEvent.keyDown(screen.getByRole('button', { name: 'Tue: 20' }), {
    key: 'ArrowRight',
    shiftKey: true,
  });
  expect(screen.getByRole('status')).toHaveTextContent('Mon to Wed: 3 bars, total 60');
  fireEvent.keyDown(screen.getByRole('button', { name: 'Wed: 30' }), { key: 'ArrowLeft' });
  expect(screen.getByRole('button', { name: 'Tue: 20' })).toHaveFocus();
  fireEvent.keyDown(screen.getByRole('button', { name: 'Tue: 20' }), { key: 'Escape' });
  expect(screen.getByRole('status')).toHaveTextContent('All 4 bars, total 60');
});

test('with no data it says so', () => {
  render(<BrushChart title="Empty" data={[]} range={null} onRangeChange={() => {}} />);
  expect(screen.getByText('No data to show.')).toBeInTheDocument();
});
