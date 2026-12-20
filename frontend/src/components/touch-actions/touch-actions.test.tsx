// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/touch-actions/
import { act, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

import { PullToRefresh } from './pull-to-refresh';
import { SwipeToDelete } from './swipe-to-delete';
import { useLongPress } from './use-long-press';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

function Pressable({ onLongPress }: { onLongPress: () => void }) {
  return <div data-testid="row" {...useLongPress({ onLongPress })} />;
}

test('a long press fires after the delay and a short press does not', () => {
  const onLongPress = vi.fn();
  render(<Pressable onLongPress={onLongPress} />);
  const row = screen.getByTestId('row');
  fireEvent.pointerDown(row, { clientX: 10, clientY: 10, button: 0 });
  void act(() => vi.advanceTimersByTime(300));
  fireEvent.pointerUp(row);
  void act(() => vi.advanceTimersByTime(500));
  expect(onLongPress).not.toHaveBeenCalled();
  fireEvent.pointerDown(row, { clientX: 10, clientY: 10, button: 0 });
  void act(() => vi.advanceTimersByTime(500));
  expect(onLongPress).toHaveBeenCalledOnce();
});

test('moving far during the press cancels it', () => {
  const onLongPress = vi.fn();
  render(<Pressable onLongPress={onLongPress} />);
  const row = screen.getByTestId('row');
  fireEvent.pointerDown(row, { clientX: 10, clientY: 10, button: 0 });
  fireEvent.pointerMove(row, { clientX: 12, clientY: 11 });
  fireEvent.pointerMove(row, { clientX: 60, clientY: 10 });
  void act(() => vi.advanceTimersByTime(800));
  expect(onLongPress).not.toHaveBeenCalled();
});

test('useLongPress returns the handlers and turns the touch callout off', () => {
  const { result } = renderHook(() => useLongPress({ onLongPress: () => {} }));
  expect(Object.keys(result.current)).toEqual(
    expect.arrayContaining([
      'onPointerDown',
      'onPointerMove',
      'onPointerUp',
      'onPointerCancel',
      'style',
    ]),
  );
  expect(result.current.style).toEqual({ WebkitTouchCallout: 'none' });
});

test('SwipeToDelete has a named Delete button, opens on focus and deletes only on press', () => {
  const onDelete = vi.fn();
  render(
    <SwipeToDelete itemLabel="Lunch" onDelete={onDelete}>
      <p>Lunch 12 USD</p>
    </SwipeToDelete>,
  );
  const button = screen.getByRole('button', { name: 'Delete Lunch' });
  const row = screen.getByText('Lunch 12 USD').parentElement as HTMLElement;
  expect(row.style.transform).toBe('translateX(0px)');
  void act(() => button.focus());
  expect(row.style.transform).toBe('translateX(-88px)');
  expect(onDelete).not.toHaveBeenCalled();
  fireEvent.click(button);
  expect(onDelete).toHaveBeenCalledOnce();
});

test('a long drag keeps the row open and a short one closes it', () => {
  render(
    <SwipeToDelete itemLabel="Lunch" onDelete={() => {}}>
      <p>Lunch 12 USD</p>
    </SwipeToDelete>,
  );
  const row = screen.getByText('Lunch 12 USD').parentElement as HTMLElement;
  fireEvent.pointerDown(row, { clientX: 300 });
  fireEvent.pointerMove(row, { clientX: 200 });
  fireEvent.pointerUp(row);
  expect(row.style.transform).toBe('translateX(-88px)');
  fireEvent.pointerDown(row, { clientX: 300 });
  fireEvent.pointerMove(row, { clientX: 400 });
  fireEvent.pointerUp(row);
  expect(row.style.transform).toBe('translateX(0px)');
  fireEvent.pointerDown(row, { clientX: 300 });
  fireEvent.pointerMove(row, { clientX: 280 });
  fireEvent.pointerUp(row);
  expect(row.style.transform).toBe('translateX(0px)');
});

test('PullToRefresh refreshes after a long pull, says each state and ignores a mouse', async () => {
  const onRefresh = vi.fn(() => Promise.resolve());
  render(
    <PullToRefresh onRefresh={onRefresh}>
      <p>Rows</p>
    </PullToRefresh>,
  );
  const area = screen.getByText('Rows').parentElement as HTMLElement;
  fireEvent.pointerDown(area, { clientY: 0, pointerType: 'mouse' });
  fireEvent.pointerMove(area, { clientY: 300 });
  fireEvent.pointerUp(area);
  expect(onRefresh).not.toHaveBeenCalled();
  fireEvent.pointerDown(area, { clientY: 0, pointerType: 'touch' });
  fireEvent.pointerMove(area, { clientY: 60 });
  expect(screen.getByRole('status')).toHaveTextContent('Pull to refresh');
  fireEvent.pointerMove(area, { clientY: 200 });
  expect(screen.getByRole('status')).toHaveTextContent('Release to refresh');
  await act(async () => {
    fireEvent.pointerUp(area);
    await Promise.resolve();
  });
  expect(onRefresh).toHaveBeenCalledOnce();
  expect(screen.getByRole('status')).toHaveTextContent('');
});

test('a short pull springs back and the Refresh button does the same job', async () => {
  const onRefresh = vi.fn(() => Promise.resolve());
  render(
    <PullToRefresh onRefresh={onRefresh}>
      <p>Rows</p>
    </PullToRefresh>,
  );
  const area = screen.getByText('Rows').parentElement as HTMLElement;
  fireEvent.pointerDown(area, { clientY: 0, pointerType: 'touch' });
  fireEvent.pointerMove(area, { clientY: 40 });
  fireEvent.pointerUp(area);
  expect(onRefresh).not.toHaveBeenCalled();
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
    await Promise.resolve();
  });
  expect(onRefresh).toHaveBeenCalledOnce();
});

test('a long press that is still running when the row unmounts never fires', () => {
  const onLongPress = vi.fn();
  const { unmount } = render(<Pressable onLongPress={onLongPress} />);
  fireEvent.pointerDown(screen.getByTestId('row'), { clientX: 10, clientY: 10, button: 0 });
  unmount();
  void act(() => vi.advanceTimersByTime(800));
  expect(onLongPress).not.toHaveBeenCalled();
});

test('a click on a button inside a SwipeToDelete row still fires and the pointer is not captured', () => {
  const onClick = vi.fn();
  render(
    <SwipeToDelete itemLabel="Lunch" onDelete={() => {}}>
      <button type="button" onClick={onClick}>
        Edit
      </button>
    </SwipeToDelete>,
  );
  const button = screen.getByRole('button', { name: 'Edit' });
  const row = button.parentElement as HTMLElement;
  const capture = vi.fn();
  row.setPointerCapture = capture;
  fireEvent.pointerDown(button, { clientX: 300, clientY: 10, pointerId: 3 });
  fireEvent.pointerMove(button, { clientX: 302, clientY: 11, pointerId: 3 });
  fireEvent.pointerUp(button, { pointerId: 3 });
  fireEvent.click(button);
  expect(capture).not.toHaveBeenCalled();
  expect(onClick).toHaveBeenCalledOnce();
  expect(row.style.transform).toBe('translateX(0px)');
});

test('SwipeToDelete captures the pointer at the first horizontal move and ends the drag when the capture is lost', () => {
  render(
    <SwipeToDelete itemLabel="Lunch" onDelete={() => {}}>
      <p>Lunch 12 USD</p>
    </SwipeToDelete>,
  );
  const row = screen.getByText('Lunch 12 USD').parentElement as HTMLElement;
  const capture = vi.fn();
  row.setPointerCapture = capture;
  fireEvent.pointerDown(row, { clientX: 300, pointerId: 7 });
  expect(capture).not.toHaveBeenCalled();
  fireEvent.pointerMove(row, { clientX: 200, pointerId: 7 });
  expect(capture).toHaveBeenCalledWith(7);
  fireEvent.lostPointerCapture(row);
  expect(row.style.transform).toBe('translateX(-88px)');
  // The drag is over: a later move without a new press changes nothing.
  fireEvent.pointerMove(row, { clientX: 400 });
  expect(row.style.transform).toBe('translateX(-88px)');
});
