// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/error-screens/
import { act, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, expect, test, vi } from 'vitest';

import { RequestError } from '../../lib/api';
import {
  AppErrorBoundary,
  ErrorState,
  NotFoundPage,
  OfflineState,
  PermissionDenied,
  RequestErrorScreen,
  ServerError,
  SessionExpired,
} from './error-screens';
import { errorSituation } from './error-situation';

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

function setOnline(online: boolean) {
  Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => online });
  window.dispatchEvent(new Event(online ? 'online' : 'offline'));
}

afterEach(() => setOnline(true));

test('a session expired screen signs in by link, by handler, or by reloading (#312)', () => {
  const { rerender } = render(<SessionExpired signInHref="/sign-in" />);
  expect(screen.getByRole('status')).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Your session has ended' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Sign in again' })).toHaveAttribute('href', '/sign-in');
  const onSignIn = vi.fn();
  rerender(<SessionExpired onSignIn={onSignIn} />);
  fireEvent.click(screen.getByRole('button', { name: 'Sign in again' }));
  expect(onSignIn).toHaveBeenCalledTimes(1);
});

test('a server error is announced at once and retries (#312)', () => {
  const onRetry = vi.fn();
  render(<ServerError onRetry={onRetry} />);
  expect(screen.getByRole('alert')).toHaveTextContent('The server is not available');
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(onRetry).toHaveBeenCalledTimes(1);
});

test('errorSituation reads the status and kind of a request error (#312)', () => {
  expect(errorSituation(new RequestError('x', 404), true)).toBe('not-found');
  expect(errorSituation(new RequestError('x', 403), true)).toBe('no-access');
  expect(errorSituation(new RequestError('x', 401), true)).toBe('signed-out');
  expect(errorSituation(new RequestError('x', 500), true)).toBe('server');
  expect(errorSituation(new RequestError('x', 503), true)).toBe('server');
  expect(errorSituation(new RequestError('x', undefined, 'timeout'), true)).toBe('server');
  expect(errorSituation(new RequestError('x', undefined, 'network'), true)).toBe('server');
  expect(errorSituation(new RequestError('x', 400), true)).toBe('error');
  expect(errorSituation(new Error('x'), true)).toBe('error');
  expect(errorSituation('anything', true)).toBe('error');
  // Offline wins over everything else.
  expect(errorSituation(new RequestError('x', 404), false)).toBe('offline');
  expect(errorSituation(new RequestError('x', undefined, 'network'), false)).toBe('offline');
});

test('the request error screen shows the screen for the situation (#312)', () => {
  const { rerender } = render(
    <RequestErrorScreen error={new RequestError('x', 404)} homeHref="/" />,
  );
  expect(screen.getByRole('heading', { name: 'Page not found' })).toBeInTheDocument();
  rerender(<RequestErrorScreen error={new RequestError('x', 403)} onBack={() => {}} />);
  expect(screen.getByRole('heading', { name: 'You do not have access' })).toBeInTheDocument();
  rerender(<RequestErrorScreen error={new RequestError('x', 401)} />);
  expect(screen.getByRole('heading', { name: 'Your session has ended' })).toBeInTheDocument();
  rerender(<RequestErrorScreen error={new RequestError('x', 502)} onRetry={() => {}} />);
  expect(screen.getByRole('heading', { name: 'The server is not available' })).toBeInTheDocument();
  rerender(
    <RequestErrorScreen error={new RequestError('x', 400)} title="Entries could not be loaded" />,
  );
  expect(screen.getByRole('heading', { name: 'Entries could not be loaded' })).toBeInTheDocument();
});

test('offline, the request error screen shows the offline screen and retries once the connection is back (#312)', () => {
  setOnline(false);
  const onRetry = vi.fn();
  render(
    <RequestErrorScreen error={new RequestError('x', undefined, 'network')} onRetry={onRetry} />,
  );
  expect(screen.getByRole('heading', { name: 'You are offline' })).toBeInTheDocument();
  expect(onRetry).not.toHaveBeenCalled();
  act(() => setOnline(true));
  expect(onRetry).toHaveBeenCalledTimes(1);
  expect(screen.getByRole('heading', { name: 'The server is not available' })).toBeInTheDocument();
});

function Boom({ fail }: { fail: boolean }) {
  if (fail) throw new Error('render failed');
  return <p>Content</p>;
}

test('the app error boundary catches a render error, reports it, and resets when its key changes (#312)', () => {
  const quiet = vi.spyOn(console, 'error').mockImplementation(() => {});
  const onError = vi.fn();
  function Harness() {
    const [key, setKey] = useState('/a');
    const [fail, setFail] = useState(true);
    return (
      <>
        <button
          type="button"
          onClick={() => {
            setFail(false);
            setKey('/b');
          }}
        >
          Next page
        </button>
        <AppErrorBoundary resetKey={key} onError={onError}>
          <Boom fail={fail} />
        </AppErrorBoundary>
      </>
    );
  }
  render(<Harness />);
  expect(screen.getByRole('alert')).toHaveTextContent('Something went wrong');
  expect(screen.getByRole('button', { name: 'Reload page' })).toBeInTheDocument();
  expect(onError).toHaveBeenCalledTimes(1);
  expect(onError.mock.calls[0]?.[0]).toBeInstanceOf(Error);
  fireEvent.click(screen.getByRole('button', { name: 'Next page' }));
  expect(screen.getByText('Content')).toBeInTheDocument();
  expect(screen.queryByRole('alert')).toBeNull();
  quiet.mockRestore();
});
