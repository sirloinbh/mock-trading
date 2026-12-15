// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/feedback-button/
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, test, vi } from 'vitest';

import { FeedbackButton } from './feedback-button';

function open() {
  fireEvent.click(screen.getByRole('button', { name: 'Send feedback' }));
}

test('Send waits for a message, then sends the category and the trimmed text and says it was sent', async () => {
  const onSend = vi.fn(() => Promise.resolve());
  render(<FeedbackButton onSend={onSend} />);
  open();
  const send = screen.getByRole('button', { name: 'Send' });
  expect(send).toHaveAttribute('aria-disabled', 'true');
  fireEvent.click(send);
  expect(onSend).not.toHaveBeenCalled();

  fireEvent.click(screen.getByRole('radio', { name: 'Bug' }));
  fireEvent.change(screen.getByLabelText('Your message'), {
    target: { value: '  Save is slow  ' },
  });
  expect(send).not.toHaveAttribute('aria-disabled');
  fireEvent.click(send);

  await waitFor(() =>
    expect(screen.getByRole('status')).toHaveTextContent('Your feedback was sent.'),
  );
  expect(onSend).toHaveBeenCalledWith({ category: 'bug', message: 'Save is slow' });
});

test('a failed send keeps the text and says so in an alert, and a retry can succeed', async () => {
  const onSend = vi
    .fn()
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValueOnce(undefined);
  render(<FeedbackButton onSend={onSend} />);
  open();
  fireEvent.change(screen.getByLabelText('Your message'), { target: { value: 'Hello' } });
  fireEvent.click(screen.getByRole('button', { name: 'Send' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('could not be sent');
  expect(screen.getByLabelText('Your message')).toHaveValue('Hello');

  fireEvent.click(screen.getByRole('button', { name: 'Send' }));
  await waitFor(() => expect(screen.getByRole('status')).toBeInTheDocument());
  expect(onSend).toHaveBeenCalledTimes(2);
});

test('a message over 2000 characters is not sent', () => {
  const onSend = vi.fn();
  render(<FeedbackButton onSend={onSend} />);
  open();
  fireEvent.change(screen.getByLabelText('Your message'), { target: { value: 'a'.repeat(2001) } });
  fireEvent.click(screen.getByRole('button', { name: 'Send' }));
  expect(onSend).not.toHaveBeenCalled();
  expect(screen.getByText(/1 over the limit/)).toBeInTheDocument();
});

test('the form is empty again when it is opened after a sent message', async () => {
  render(<FeedbackButton onSend={() => Promise.resolve()} />);
  open();
  fireEvent.change(screen.getByLabelText('Your message'), { target: { value: 'First' } });
  fireEvent.click(screen.getByRole('button', { name: 'Send' }));
  await screen.findByRole('status');
  fireEvent.click(screen.getByRole('button', { name: 'Done' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  // The trigger is hidden from the accessibility tree until the closing dialog has cleaned up, so wait for it
  // instead of clicking at once, and wait for the reopened form instead of reading it in the same tick.
  fireEvent.click(await screen.findByRole('button', { name: 'Send feedback' }));
  await waitFor(() => expect(screen.getByLabelText('Your message')).toHaveValue(''));
});
