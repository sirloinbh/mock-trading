// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/relative-time/
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

import { RelativeTime } from './relative-time';

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-12-23T03:00:00Z'));
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

test('it is a time element with a machine-readable dateTime and the relative text', () => {
  render(<RelativeTime date="2026-12-23T02:57:00Z" />);
  const time = screen.getByRole('time');
  expect(time.tagName).toBe('TIME');
  expect(time).toHaveAttribute('datetime', '2026-12-23T02:57:00.000Z');
});

test('it updates itself after a minute', () => {
  render(<RelativeTime date="2026-12-23T02:59:30Z" />);
  expect(screen.getByRole('time')).toHaveTextContent('just now');
  act(() => {
    vi.advanceTimersByTime(60_000);
  });
  expect(screen.getByRole('time')).toHaveTextContent('1 min. ago');
});

test('screen readers get the full date after the relative text', () => {
  render(<RelativeTime date="2026-12-23T02:57:00Z" />);
  expect(screen.getByRole('time')).toHaveTextContent('3 min. ago, Dec 23, 2026, 11:57 AM');
});

test('hover shows the full date and time', () => {
  render(<RelativeTime date="2026-12-23T02:57:00Z" />);
  fireEvent.pointerMove(screen.getByRole('time'));
  act(() => {
    vi.advanceTimersByTime(500);
  });
  expect(screen.getByRole('tooltip')).toHaveTextContent('Dec 23, 2026, 11:57 AM');
});

test('a bad date renders nothing', () => {
  const { container } = render(<RelativeTime date="nope" />);
  expect(container).toBeEmptyDOMElement();
});
