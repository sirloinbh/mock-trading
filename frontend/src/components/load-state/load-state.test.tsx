// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/load-state/
import { act, fireEvent, render, screen } from '@testing-library/react';
import { expect, test, vi } from 'vitest';

import { beginActivity } from '../../lib/activity';
import { ActivityIndicator, LoadFailed, LoadingRegion, RetryButton } from './load-state';

test('a loading region is a named, busy status with hidden placeholder shapes', () => {
  const { container } = render(<LoadingRegion label="Loading entries" />);
  const region = screen.getByRole('status', { name: 'Loading entries' });
  expect(region).toHaveAttribute('aria-busy', 'true');
  expect(
    container.querySelectorAll('[data-slot="skeleton"][aria-hidden="true"]').length,
  ).toBeGreaterThan(0);
});

test('the shape and the number of rows or cards can be chosen', () => {
  const { container, rerender } = render(<LoadingRegion label="Loading" shape="rows" rows={4} />);
  expect(container.querySelectorAll('[data-slot="skeleton-list"] > div')).toHaveLength(4);
  rerender(<LoadingRegion label="Loading" shape="card" />);
  expect(container.querySelectorAll('[data-slot="skeleton-card"]')).toHaveLength(1);
  rerender(<LoadingRegion label="Loading" shape="cards" rows={2} />);
  expect(container.querySelectorAll('[data-slot="skeleton-card"]')).toHaveLength(2);
});

test('a failed load is announced and its retry calls onRetry', () => {
  const onRetry = vi.fn();
  render(<LoadFailed message="Entries could not be loaded." onRetry={onRetry} />);
  expect(screen.getByRole('alert')).toHaveTextContent('Entries could not be loaded.');
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(onRetry).toHaveBeenCalledTimes(1);
});

test('without onRetry the message is shown alone, and a custom retry label is used', () => {
  const { rerender } = render(<LoadFailed message="Gone." />);
  expect(screen.queryByRole('button')).toBeNull();
  rerender(<LoadFailed message="Gone." onRetry={() => {}} retryLabel="Reload" />);
  expect(screen.getByRole('button', { name: 'Reload' })).toBeInTheDocument();
});

test('while retrying the button stays focusable, shows a spinner and ignores clicks', () => {
  const onRetry = vi.fn();
  render(<RetryButton onRetry={onRetry} pending />);
  const button = screen.getByRole('button', { name: /Try again/ });
  expect(button).toHaveAttribute('aria-disabled', 'true');
  expect(button).not.toBeDisabled();
  expect(screen.getByRole('status', { name: 'Trying again' })).toBeInTheDocument();
  button.focus();
  expect(button).toHaveFocus();
  fireEvent.click(button);
  expect(onRetry).not.toHaveBeenCalled();
});

test('when the focused retry button leaves the page, focus moves to the nearest named region', () => {
  const { rerender } = render(
    <main>
      <section aria-label="Entries">
        <RetryButton onRetry={() => {}} />
      </section>
    </main>,
  );
  screen.getByRole('button', { name: 'Try again' }).focus();
  rerender(
    <main>
      <section aria-label="Entries">
        <p>Loaded</p>
      </section>
    </main>,
  );
  expect(screen.getByRole('region', { name: 'Entries' })).toHaveFocus();
});

test('without a named region focus goes to main, and an unfocused button moves nothing', () => {
  const { rerender } = render(
    <main>
      <RetryButton onRetry={() => {}} />
    </main>,
  );
  screen.getByRole('button', { name: 'Try again' }).focus();
  rerender(<main>Done</main>);
  expect(screen.getByRole('main')).toHaveFocus();

  rerender(
    <main>
      <RetryButton onRetry={() => {}} />
    </main>,
  );
  (document.activeElement as HTMLElement).blur();
  rerender(<main>Done again</main>);
  expect(screen.getByRole('main')).not.toHaveFocus();
});

test('the activity indicator shows a spinner only for a wait over 300 ms, then stays at least 500 ms (#313)', () => {
  vi.useFakeTimers();
  render(<ActivityIndicator />);
  expect(screen.queryByRole('status', { name: 'Loading' })).toBeNull();
  let end!: () => void;
  act(() => {
    end = beginActivity();
  });
  act(() => {
    vi.advanceTimersByTime(299);
  });
  expect(screen.queryByRole('status', { name: 'Loading' })).toBeNull();
  act(() => {
    vi.advanceTimersByTime(1);
  });
  expect(screen.getByRole('status', { name: 'Loading' })).toBeInTheDocument();
  act(() => {
    end();
  });
  act(() => {
    vi.advanceTimersByTime(499);
  });
  expect(screen.getByRole('status', { name: 'Loading' })).toBeInTheDocument();
  act(() => {
    vi.advanceTimersByTime(1);
  });
  expect(screen.queryByRole('status', { name: 'Loading' })).toBeNull();
  vi.useRealTimers();
});

test('a quick piece of work never shows the activity indicator (#313)', () => {
  vi.useFakeTimers();
  render(<ActivityIndicator />);
  let end!: () => void;
  act(() => {
    end = beginActivity();
  });
  act(() => {
    vi.advanceTimersByTime(200);
  });
  act(() => {
    end();
  });
  act(() => {
    vi.advanceTimersByTime(1000);
  });
  expect(screen.queryByRole('status', { name: 'Loading' })).toBeNull();
  vi.useRealTimers();
});

test('the retry text and the one announced while it runs can be set by the app (#391)', () => {
  render(
    <LoadFailed
      message="Echec"
      retryLabel="Reessayer"
      pendingLabel="Nouvel essai"
      pending
      onRetry={() => {}}
    />,
  );
  expect(screen.getByRole('button', { name: /Reessayer/ })).toBeInTheDocument();
  expect(screen.getByRole('status', { name: 'Nouvel essai' })).toBeInTheDocument();
});
