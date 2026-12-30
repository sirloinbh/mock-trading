// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/offline-banner/
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';

import { OfflineBanner } from './offline-banner';

function setOnline(value: boolean) {
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(value);
  act(() => {
    window.dispatchEvent(new Event(value ? 'online' : 'offline'));
  });
}

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

test('shows nothing while online', () => {
  render(<OfflineBanner />);
  expect(screen.getByRole('status')).toBeEmptyDOMElement();
  expect(screen.queryByText('You are offline')).toBeNull();
});

test('shows and announces "You are offline" when the connection goes', () => {
  render(<OfflineBanner />);
  setOnline(false);
  expect(screen.getByRole('status')).toHaveTextContent('You are offline');
});

test('starts offline when the page opens without a connection', () => {
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
  render(<OfflineBanner />);
  expect(screen.getByRole('status')).toHaveTextContent('You are offline');
});

test('says "Back online" after reconnecting, then hides', () => {
  vi.useFakeTimers();
  render(<OfflineBanner backOnlineMs={3000} />);
  setOnline(false);
  setOnline(true);
  expect(screen.getByRole('status')).toHaveTextContent('Back online');
  act(() => {
    vi.advanceTimersByTime(2999);
  });
  expect(screen.getByRole('status')).toHaveTextContent('Back online');
  act(() => {
    vi.advanceTimersByTime(1);
  });
  expect(screen.getByRole('status')).toBeEmptyDOMElement();
});

test('going offline again during "Back online" shows offline at once', () => {
  vi.useFakeTimers();
  render(<OfflineBanner />);
  setOnline(false);
  setOnline(true);
  setOnline(false);
  expect(screen.getByRole('status')).toHaveTextContent('You are offline');
  act(() => {
    vi.advanceTimersByTime(10000);
  });
  expect(screen.getByRole('status')).toHaveTextContent('You are offline');
});
