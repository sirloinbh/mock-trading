// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/toasts/
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeAll, expect, test, vi } from 'vitest';

import { RequestError } from '../../lib/api';
import { BusyButton } from '../busy-button/busy-button';
import { toast, Toaster } from '../ui/sonner';
import { type ActionMessages, PENDING_TOAST_DELAY_MS, useAction } from './use-action';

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
  vi.useRealTimers();
});

function SaveButton({
  task,
  messages,
}: {
  task: (key: string) => Promise<unknown>;
  messages: ActionMessages<unknown>;
}) {
  const { busy, run } = useAction();
  return (
    <BusyButton busy={busy} busyLabel="Saving" onClick={() => void run(task, messages)}>
      Save
    </BusyButton>
  );
}

test('a successful action shows its success message and resolves with the result (#314)', async () => {
  let result: unknown;
  function Harness() {
    const { run } = useAction();
    return (
      <button
        type="button"
        onClick={() => {
          void run(() => Promise.resolve(7), { success: (n) => `Saved ${n} entries` }).then(
            (value) => {
              result = value;
            },
          );
        }}
      >
        Save
      </button>
    );
  }
  render(
    <>
      <Toaster />
      <Harness />
    </>,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  expect(await screen.findByText('Saved 7 entries')).toBeInTheDocument();
  expect(result).toBe(7);
});

test('a failed action shows the summary with the server reason, and Try again runs it again (#314)', async () => {
  const task = vi
    .fn<() => Promise<string>>()
    .mockRejectedValueOnce(new RequestError('The title is too long', 400))
    .mockResolvedValueOnce('ok');
  render(
    <>
      <Toaster />
      <SaveButton
        task={task}
        messages={{ success: 'Entry saved', error: 'Could not save the entry' }}
      />
    </>,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  expect(await screen.findByText('Could not save the entry')).toBeInTheDocument();
  expect(screen.getByText('The title is too long')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(await screen.findByText('Entry saved')).toBeInTheDocument();
  expect(task).toHaveBeenCalledTimes(2);
});

test('Try again gives the task the same key, and a new press gives a new one (#365)', async () => {
  const task = vi
    .fn<(key: string) => Promise<string>>()
    .mockRejectedValueOnce(new RequestError('The request timed out', 0))
    .mockResolvedValue('ok');
  render(
    <>
      <Toaster />
      <SaveButton task={task} messages={{ success: 'Entry saved' }} />
    </>,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Try again' }));
  await screen.findByText('Entry saved');
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(task).toHaveBeenCalledTimes(3));
  const [first, retry, next] = task.mock.calls.map(([key]) => key);
  expect(first).toBeTruthy();
  expect(retry).toBe(first);
  expect(next).not.toBe(first);
});

test('without an error summary the reason is the message, and retry can be turned off (#314)', async () => {
  render(
    <>
      <Toaster />
      <SaveButton
        task={() => Promise.reject(new Error('Cannot reach the server'))}
        messages={{ retry: false }}
      />
    </>,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  expect(await screen.findByText('Cannot reach the server')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
});

test('a second press while the action runs does nothing (#314)', async () => {
  let finish!: () => void;
  const task = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)));
  render(
    <>
      <Toaster />
      <SaveButton task={task} messages={{ success: 'Entry saved' }} />
    </>,
  );
  const button = screen.getByRole('button', { name: 'Save' });
  fireEvent.click(button);
  await waitFor(() => expect(button).toHaveAttribute('aria-busy', 'true'));
  fireEvent.click(button);
  expect(task).toHaveBeenCalledTimes(1);
  act(() => finish());
  expect(await screen.findByText('Entry saved')).toBeInTheDocument();
});

test('a slow action shows its pending message, which the result replaces (#314)', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  let finish!: () => void;
  render(
    <>
      <Toaster />
      <SaveButton
        task={() => new Promise<void>((resolve) => (finish = resolve))}
        messages={{ pending: 'Saving the entry', success: 'Entry saved' }}
      />
    </>,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  expect(screen.queryByText('Saving the entry')).toBeNull();
  await act(() => vi.advanceTimersByTimeAsync(PENDING_TOAST_DELAY_MS));
  expect(await screen.findByText('Saving the entry')).toBeInTheDocument();
  act(() => finish());
  expect(await screen.findByText('Entry saved')).toBeInTheDocument();
  await waitFor(() => expect(screen.queryByText('Saving the entry')).toBeNull());
});

test('a quick action never shows its pending message (#314)', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  render(
    <>
      <Toaster />
      <SaveButton
        task={() => Promise.resolve()}
        messages={{ pending: 'Saving the entry', success: 'Entry saved' }}
      />
    </>,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  expect(await screen.findByText('Entry saved')).toBeInTheDocument();
  await act(() => vi.advanceTimersByTimeAsync(PENDING_TOAST_DELAY_MS * 2));
  expect(screen.queryByText('Saving the entry')).toBeNull();
});
