// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/load-state/
import { act, render, renderHook, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

import { DelayedSpinner } from './load-state';
import { SPINNER_DELAY_MS, SPINNER_MIN_MS, useDelayed } from './use-delayed';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

const tick = (ms: number) => {
  void act(() => {
    vi.advanceTimersByTime(ms);
  });
};

test('a wait that ends before the delay shows nothing', () => {
  const { result, rerender } = renderHook(({ active }) => useDelayed(active), {
    initialProps: { active: true },
  });
  tick(SPINNER_DELAY_MS - 1);
  expect(result.current).toBe(false);
  rerender({ active: false });
  tick(1000);
  expect(result.current).toBe(false);
});

test('a long wait shows after the delay and stays for the minimum time after it ends', () => {
  const { result, rerender } = renderHook(({ active }) => useDelayed(active), {
    initialProps: { active: true },
  });
  tick(SPINNER_DELAY_MS);
  expect(result.current).toBe(true);
  tick(100);
  rerender({ active: false });
  tick(SPINNER_MIN_MS - 100 - 1);
  expect(result.current).toBe(true);
  tick(1);
  expect(result.current).toBe(false);
});

test('the delay and the minimum can be set', () => {
  const { result, rerender } = renderHook(() => useDelayed(true, { delayMs: 50, minMs: 0 }));
  tick(50);
  expect(result.current).toBe(true);
  rerender();
  expect(result.current).toBe(true);
});

test('the delayed spinner reserves its space, announces itself only once shown, and goes away again', () => {
  const { container, rerender } = render(<DelayedSpinner active label="Saving entry" />);
  expect(container.querySelector('[data-slot="delayed-spinner"]')).toHaveClass('size-6');
  expect(screen.queryByRole('status')).toBeNull();
  tick(SPINNER_DELAY_MS);
  expect(screen.getByRole('status', { name: 'Saving entry' })).toBeInTheDocument();
  rerender(<DelayedSpinner active={false} label="Saving entry" />);
  tick(SPINNER_MIN_MS);
  expect(screen.queryByRole('status')).toBeNull();
  expect(container.querySelector('[data-slot="delayed-spinner"]')).not.toBeNull();
});
