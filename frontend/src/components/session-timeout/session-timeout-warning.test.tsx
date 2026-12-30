// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/session-timeout/
import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

import { SessionTimeoutWarning } from './session-timeout-warning';
import { formatCountdown } from './use-session-timeout';

const START = new Date('2026-12-23T03:00:00Z').getTime();
const at = (ms: number) => new Date(START + ms);

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(START);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

// One second at a time, so React renders (and sets the next timer) between the ticks, as it does in a browser.
function advance(ms: number) {
  for (let left = ms; left > 0; left -= 1000) {
    act(() => {
      vi.advanceTimersByTime(Math.min(1000, left));
    });
  }
}

test('nothing shows before the warning time', () => {
  render(<SessionTimeoutWarning expiresAt={at(10 * 60_000)} />);
  expect(screen.queryByRole('dialog')).toBeNull();
  advance(7 * 60_000);
  expect(screen.queryByRole('dialog')).toBeNull();
});

test('the warning opens at the warning time with the remaining time', () => {
  render(<SessionTimeoutWarning expiresAt={at(5 * 60_000)} warnBeforeMs={2 * 60_000} />);
  advance(3 * 60_000);
  expect(screen.getByRole('dialog', { name: 'Your session is about to end' })).toBeInTheDocument();
  expect(screen.getByRole('status')).toHaveTextContent('Your session ends in 2 minutes.');
  expect(screen.getByText('2:00')).toBeInTheDocument();
});

test('the countdown counts down each second and the spoken text changes once a minute', () => {
  render(<SessionTimeoutWarning expiresAt={at(90_000)} />);
  expect(screen.getByText('1:30')).toBeInTheDocument();
  expect(screen.getByRole('status')).toHaveTextContent('2 minutes');
  advance(1000);
  expect(screen.getByText('1:29')).toBeInTheDocument();
  advance(30_000);
  expect(screen.getByText('0:59')).toBeInTheDocument();
  expect(screen.getByRole('status')).toHaveTextContent('less than a minute');
});

test('"Stay signed in" calls onExtend, and the dialog closes when the expiry moves later', async () => {
  vi.useRealTimers();
  const onExtend = vi.fn().mockResolvedValue(undefined);
  const view = render(
    <SessionTimeoutWarning expiresAt={new Date(Date.now() + 60_000)} onExtend={onExtend} />,
  );
  await userEvent.click(screen.getByRole('button', { name: 'Stay signed in' }));
  expect(onExtend).toHaveBeenCalledTimes(1);
  // Still open until the app passes the new time.
  expect(screen.getByRole('dialog')).toBeInTheDocument();
  view.rerender(
    <SessionTimeoutWarning expiresAt={new Date(Date.now() + 30 * 60_000)} onExtend={onExtend} />,
  );
  await vi.waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
});

test('a failed extend says so and keeps the dialog', async () => {
  vi.useRealTimers();
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  const onExtend = vi.fn().mockRejectedValue(new Error('network'));
  render(<SessionTimeoutWarning expiresAt={new Date(Date.now() + 60_000)} onExtend={onExtend} />);
  await userEvent.click(screen.getByRole('button', { name: 'Stay signed in' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Could not extend the session');
  expect(screen.getByRole('dialog')).toBeInTheDocument();
});

test('"Sign out" calls onSignOut and is hidden when there is no handler', async () => {
  vi.useRealTimers();
  const onSignOut = vi.fn();
  const view = render(
    <SessionTimeoutWarning expiresAt={new Date(Date.now() + 60_000)} onSignOut={onSignOut} />,
  );
  await userEvent.click(screen.getByRole('button', { name: 'Sign out' }));
  expect(onSignOut).toHaveBeenCalledTimes(1);
  view.rerender(<SessionTimeoutWarning expiresAt={new Date(Date.now() + 60_000)} />);
  expect(screen.queryByRole('button', { name: 'Sign out' })).toBeNull();
});

test('Escape does not close the dialog', async () => {
  vi.useRealTimers();
  render(<SessionTimeoutWarning expiresAt={new Date(Date.now() + 60_000)} />);
  await userEvent.keyboard('{Escape}');
  expect(screen.getByRole('dialog')).toBeInTheDocument();
});

test('at expiry it gives way to the SessionExpired screen', () => {
  render(<SessionTimeoutWarning expiresAt={at(30_000)} signInHref="/sign-in" />);
  expect(screen.getByRole('dialog')).toBeInTheDocument();
  advance(30_000);
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(screen.getByText('Your session has ended')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Sign in again' })).toHaveAttribute('href', '/sign-in');
});

test('an unknown expiry shows nothing, and an already past expiry shows the ended screen', () => {
  const view = render(<SessionTimeoutWarning expiresAt={null} />);
  expect(view.container).toBeEmptyDOMElement();
  view.rerender(<SessionTimeoutWarning expiresAt={at(-1000)} />);
  expect(screen.getByText('Your session has ended')).toBeInTheDocument();
});

test('formatCountdown rounds up to the second', () => {
  expect(formatCountdown(120_000)).toBe('2:00');
  expect(formatCountdown(65_000)).toBe('1:05');
  expect(formatCountdown(64_100)).toBe('1:05');
  expect(formatCountdown(0)).toBe('0:00');
});

test('"Stay signed in" has focus when the dialog opens', async () => {
  vi.useRealTimers();
  render(
    <SessionTimeoutWarning expiresAt={new Date(Date.now() + 60_000)} onSignOut={() => undefined} />,
  );
  await vi.waitFor(() =>
    expect(screen.getByRole('button', { name: 'Stay signed in' })).toHaveFocus(),
  );
});
