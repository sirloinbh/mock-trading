// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/chart/
import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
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
  fireEvent.pointerEnter(screen.getByRole('button', { name: 'Tue: 20' }), { buttons: 1 });
  fireEvent.pointerEnter(screen.getByRole('button', { name: 'Wed: 30' }), { buttons: 1 });
  fireEvent.pointerUp(screen.getByRole('figure', { name: 'Spending' }));
  fireEvent.pointerEnter(screen.getByRole('button', { name: 'Thu: no value' }));
  expect(onRange).toHaveBeenLastCalledWith({ start: 0, end: 2 });
  expect(screen.getByRole('status')).toHaveTextContent('Mon to Wed: 3 bars, total 60');
  fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
  expect(onRange).toHaveBeenLastCalledWith(null);
  expect(screen.queryByRole('button', { name: 'Clear' })).toBeNull();
});

const bar = (name: string) => screen.getByRole('button', { name });
const tap = (name: string) => {
  fireEvent.pointerDown(bar(name), { pointerType: 'touch', buttons: 1 });
  fireEvent.pointerUp(bar(name), { pointerType: 'touch' });
  fireEvent.click(bar(name), { detail: 1 });
};

test('a drag released outside the chart is over: moving over bars changes nothing (#356)', () => {
  const onRange = vi.fn();
  render(<Linked onRange={onRange} />);
  fireEvent.pointerDown(bar('Mon: 10'), { buttons: 1 });
  fireEvent.pointerUp(document.body);
  fireEvent.pointerEnter(bar('Wed: 30'), { buttons: 1 });
  expect(onRange).toHaveBeenCalledTimes(1);
  // Released outside the window, where no pointerup arrives: no button is down when the pointer is back.
  fireEvent.pointerDown(bar('Mon: 10'), { buttons: 1 });
  fireEvent.pointerEnter(bar('Wed: 30'), { buttons: 0 });
  expect(onRange).toHaveBeenLastCalledWith({ start: 0, end: 0 });
});

test('a mouse click picks once, on pointerdown, and does not start a tap range (#356)', () => {
  const onRange = vi.fn();
  render(<Linked onRange={onRange} />);
  for (const name of ['Mon: 10', 'Wed: 30']) {
    fireEvent.pointerDown(bar(name), { pointerType: 'mouse', buttons: 1 });
    fireEvent.pointerUp(bar(name), { pointerType: 'mouse' });
    fireEvent.click(bar(name), { detail: 1 });
  }
  expect(onRange.mock.calls).toEqual([[{ start: 0, end: 0 }], [{ start: 2, end: 2 }]]);
});

test('a tap picks a bar, a second tap extends to it, and a third starts again (#356)', () => {
  render(<Linked />);
  tap('Wed: 30');
  expect(screen.getByRole('status')).toHaveTextContent('Wed to Wed: 1 bar');
  tap('Mon: 10');
  expect(screen.getByRole('status')).toHaveTextContent('Mon to Wed: 3 bars');
  tap('Tue: 20');
  expect(screen.getByRole('status')).toHaveTextContent('Tue to Tue: 1 bar');
  fireEvent.click(bar('Clear'));
  tap('Wed: 30');
  expect(screen.getByRole('status')).toHaveTextContent('Wed to Wed: 1 bar');
});

test('a touch swipe over the bars picks nothing and leaves scrolling to the browser (#356)', () => {
  const onRange = vi.fn();
  render(<Linked onRange={onRange} />);
  fireEvent.pointerDown(bar('Mon: 10'), { pointerType: 'touch', buttons: 1 });
  fireEvent.pointerEnter(bar('Tue: 20'), { pointerType: 'touch', buttons: 1 });
  fireEvent.pointerCancel(bar('Tue: 20'), { pointerType: 'touch' });
  expect(onRange).not.toHaveBeenCalled();
  expect(bar('Mon: 10')).not.toHaveClass('touch-none');
});

test('Enter picks the focused bar and, on another bar, extends to it (#356)', async () => {
  const user = userEvent.setup();
  render(<Linked />);
  act(() => bar('Mon: 10').focus());
  await user.keyboard('{Enter}');
  expect(screen.getByRole('status')).toHaveTextContent('Mon to Mon: 1 bar');
  await user.keyboard('{ArrowRight}{ArrowRight}{Enter}');
  expect(screen.getByRole('status')).toHaveTextContent('Mon to Wed: 3 bars');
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

test('showTotal={false} leaves the sum out of the status line (#264)', () => {
  render(
    <BrushChart
      title="Weight"
      data={data}
      range={{ start: 0, end: 1 }}
      onRangeChange={() => {}}
      showTotal={false}
    />,
  );
  expect(screen.getByRole('status')).toHaveTextContent('Mon to Tue: 2 bars');
  expect(screen.getByRole('status')).not.toHaveTextContent('total');
});

test('a line chart brushes like bars, with points in the status line and the same keyboard (#264)', () => {
  const onRange = vi.fn();
  function Line() {
    const [range, setRange] = useState<BrushRange | null>(null);
    return (
      <BrushChart
        title="Glucose"
        variant="line"
        showTotal={false}
        data={data}
        range={range}
        onRangeChange={(r) => {
          setRange(r);
          onRange(r);
        }}
      />
    );
  }
  const { container } = render(<Line />);
  expect(screen.getByRole('status')).toHaveTextContent('All 4 points');
  // The empty Thu value has no dot, and the line is split around it.
  expect(container.querySelectorAll('[data-slot="brush-dot"]')).toHaveLength(3);
  expect(container.querySelectorAll('polyline')).toHaveLength(1);
  const mon = screen.getByRole('button', { name: 'Mon: 10' });
  fireEvent.keyDown(mon, { key: 'ArrowRight', shiftKey: true });
  expect(screen.getByRole('status')).toHaveTextContent('Mon to Tue: 2 points');
  expect(screen.getByRole('button', { name: 'Tue: 20' })).toHaveFocus();
  fireEvent.keyDown(screen.getByRole('button', { name: 'Tue: 20' }), { key: 'Escape' });
  expect(onRange).toHaveBeenLastCalledWith(null);
  expect(screen.getByRole('status')).toHaveTextContent('All 4 points');
});

test('up to 11 points are all labelled; with more, long labels are thinned out and short ones are not (#357)', () => {
  const points = (count: number, label: (i: number) => string) =>
    Array.from({ length: count }, (_, i) => ({ label: label(i), value: i + 1 }));
  const labels = (data: { label: string; value: number }[]) => {
    const { container, unmount } = render(
      <BrushChart title="Weight" data={data} range={null} onRangeChange={() => {}} />,
    );
    expect(screen.getAllByRole('button')).toHaveLength(data.length);
    const texts = [...container.querySelectorAll('[data-slot="brush-scroll"] .grid > span')].map(
      (el) => el.textContent,
    );
    unmount();
    return texts;
  };
  expect(labels(points(11, (i) => `12/${i + 10}`))).toHaveLength(11);
  expect(labels(points(12, (i) => `M${i + 1}`))).toHaveLength(12);
  expect(labels(points(12, (i) => `12/${i + 10}`))).toEqual([
    '12/10',
    '12/12',
    '12/14',
    '12/16',
    '12/18',
    '12/20',
  ]);
});

test('in the line variant the arrows move one point each way, and Enter, Space and Shift+Enter pick (#354)', async () => {
  const user = userEvent.setup();
  function Line() {
    const [range, setRange] = useState<BrushRange | null>(null);
    return (
      <BrushChart
        title="Glucose"
        variant="line"
        data={data}
        range={range}
        onRangeChange={setRange}
      />
    );
  }
  render(<Line />);
  const status = screen.getByRole('status');
  act(() => bar('Mon: 10').focus());
  await user.keyboard('{ArrowRight}{ArrowRight}');
  expect(bar('Wed: 30')).toHaveFocus();
  await user.keyboard('{ArrowLeft}');
  expect(bar('Tue: 20')).toHaveFocus();
  await user.keyboard('{Enter}');
  expect(status).toHaveTextContent('Tue to Tue: 1 point');
  await user.keyboard('{ArrowRight}{ArrowRight}{Shift>}{Enter}{/Shift}');
  expect(status).toHaveTextContent('Tue to Thu: 3 points');
  await user.keyboard('{Escape} ');
  expect(status).toHaveTextContent('Thu to Thu: 1 point');
  await user.keyboard('{Shift>}{ArrowLeft}{ArrowLeft}{/Shift}');
  expect(status).toHaveTextContent('Tue to Thu: 3 points');
});
