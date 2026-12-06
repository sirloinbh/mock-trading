// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/error-screens/
import { fireEvent, render, screen } from '@testing-library/react';
import { expect, test, vi } from 'vitest';

import { ErrorState, NotFoundPage, OfflineState, PermissionDenied } from './error-screens';

test('an error state is announced at once, names the failure and retries', () => {
  const onRetry = vi.fn();
  render(<ErrorState title="Entries could not be loaded" onRetry={onRetry} />);
  expect(screen.getByRole('alert')).toBeInTheDocument();
  expect(
    screen.getByRole('heading', { level: 2, name: 'Entries could not be loaded' }),
  ).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(onRetry).toHaveBeenCalledTimes(1);
});

test('an error state has a default title, no button without a retry, and a pending retry stays focusable but does nothing', () => {
  const { rerender } = render(<ErrorState />);
  expect(screen.getByRole('heading', { name: 'Something went wrong' })).toBeInTheDocument();
  expect(screen.queryByRole('button')).toBeNull();
  const onRetry = vi.fn();
  rerender(<ErrorState onRetry={onRetry} pending />);
  const button = screen.getByRole('button', { name: /Try again/ });
  expect(button).toHaveAttribute('aria-disabled', 'true');
  fireEvent.click(button);
  expect(onRetry).not.toHaveBeenCalled();
});

test('an offline state is polite and its retry checks again', () => {
  const onRetry = vi.fn();
  render(<OfflineState onRetry={onRetry} retryLabel="Check connection" />);
  expect(screen.getByRole('status')).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'You are offline' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Check connection' }));
  expect(onRetry).toHaveBeenCalledTimes(1);
});

test('a not found page offers a link home, or a button when the app has a router', () => {
  const { rerender } = render(<NotFoundPage homeHref="/" />);
  expect(screen.getByRole('heading', { name: 'Page not found' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Go to home' })).toHaveAttribute('href', '/');
  const onGoHome = vi.fn();
  rerender(<NotFoundPage onGoHome={onGoHome} homeLabel="Back to the journal" />);
  expect(screen.queryByRole('link')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Back to the journal' }));
  expect(onGoHome).toHaveBeenCalledTimes(1);
  rerender(<NotFoundPage />);
  expect(screen.queryByRole('button')).toBeNull();
});

test('permission denied goes back, or shows another action instead', () => {
  const onBack = vi.fn();
  const { rerender } = render(<PermissionDenied onBack={onBack} />);
  expect(screen.getByRole('heading', { name: 'You do not have access' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Go back' }));
  expect(onBack).toHaveBeenCalledTimes(1);
  rerender(<PermissionDenied onBack={onBack} action={<button>Use another account</button>} />);
  expect(screen.queryByRole('button', { name: 'Go back' })).toBeNull();
  expect(screen.getByRole('button', { name: 'Use another account' })).toBeInTheDocument();
});

test('each screen marks its pattern and hides its icon from screen readers', () => {
  const { container } = render(
    <>
      <ErrorState />
      <OfflineState />
      <NotFoundPage />
      <PermissionDenied />
    </>,
  );
  expect(
    [...container.querySelectorAll('[data-pattern]')].map((el) => el.getAttribute('data-pattern')),
  ).toEqual(['error-state', 'offline-state', 'not-found-page', 'permission-denied']);
  expect(container.querySelectorAll('[aria-hidden="true"] svg')).toHaveLength(4);
});
