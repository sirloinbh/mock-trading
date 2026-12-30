// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/toasts/
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeAll, expect, test, vi } from 'vitest';

import { RequestError } from '../../lib/api';
import { toast, Toaster } from '../ui/sonner';
import { toastError, toastInfo, toastProgress, toastSaved, toastWithUndo } from './toasts';

beforeAll(() => {
  window.matchMedia ??= (query: string) =>
    ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    }) as MediaQueryList;
});

afterEach(() => {
  act(() => {
    toast.dismiss();
  });
});

test('toastSaved confirms in the notification region', async () => {
  render(<Toaster />);
  act(() => {
    toastSaved('Entry saved');
  });
  expect(await screen.findByText('Entry saved')).toBeInTheDocument();
});

test('toastWithUndo offers Undo, and pressing it calls onUndo and not onExpire', async () => {
  const onUndo = vi.fn();
  const onExpire = vi.fn();
  render(<Toaster />);
  act(() => {
    toastWithUndo({ message: 'Entry deleted', onUndo, onExpire });
  });
  await screen.findByText('Entry deleted');
  fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
  expect(onUndo).toHaveBeenCalledOnce();
  await waitFor(() => expect(screen.queryByText('Entry deleted')).toBeNull());
  expect(onExpire).not.toHaveBeenCalled();
});

test('toastWithUndo calls onExpire once when it is dismissed without an undo', async () => {
  const onUndo = vi.fn();
  const onExpire = vi.fn();
  render(<Toaster />);
  let id: string | number = '';
  act(() => {
    id = toastWithUndo({ message: 'Entry deleted', onUndo, onExpire });
  });
  await screen.findByText('Entry deleted');
  act(() => {
    toast.dismiss(id);
  });
  await waitFor(() => expect(onExpire).toHaveBeenCalledOnce());
  expect(onUndo).not.toHaveBeenCalled();
});

test('toastProgress shows the percentage, then becomes the result', async () => {
  render(<Toaster />);
  let job!: ReturnType<typeof toastProgress>;
  act(() => {
    job = toastProgress('Exporting');
  });
  expect(await screen.findByText('Exporting')).toBeInTheDocument();
  expect(screen.getByText('0%')).toBeInTheDocument();
  act(() => job.update(42.4));
  expect(await screen.findByText('42%')).toBeInTheDocument();
  act(() => job.update(250));
  expect(await screen.findByText('100%')).toBeInTheDocument();
  act(() => job.done('Export ready'));
  expect(await screen.findByText('Export ready')).toBeInTheDocument();
  await waitFor(() => expect(screen.queryByText('Exporting')).toBeNull());
});

test('toastProgress can fail', async () => {
  render(<Toaster />);
  let job!: ReturnType<typeof toastProgress>;
  act(() => {
    job = toastProgress('Importing');
  });
  await screen.findByText('Importing');
  act(() => job.fail('Import failed'));
  expect(await screen.findByText('Import failed')).toBeInTheDocument();
});

test('toastError shows the summary with the server reason under it, and Try again retries (#314)', async () => {
  const onRetry = vi.fn();
  render(<Toaster />);
  act(() => {
    toastError(new RequestError('The title is too long', 400), {
      title: 'Could not save the entry',
      onRetry,
    });
  });
  expect(await screen.findByText('Could not save the entry')).toBeInTheDocument();
  expect(screen.getByText('The title is too long')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(onRetry).toHaveBeenCalledOnce();
});

test('toastError without a title shows the reason, or the fallback when the error has none (#314)', async () => {
  render(<Toaster />);
  act(() => {
    toastError(new Error('Cannot reach the server'));
    toastError({}, { fallback: 'Could not delete the entry' });
  });
  expect(await screen.findByText('Cannot reach the server')).toBeInTheDocument();
  expect(await screen.findByText('Could not delete the entry')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
});

test('toastInfo shows a neutral message (#314)', async () => {
  render(<Toaster />);
  act(() => {
    toastInfo('A new version is ready');
  });
  expect(await screen.findByText('A new version is ready')).toBeInTheDocument();
});
