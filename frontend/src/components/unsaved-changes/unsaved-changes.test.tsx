// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/unsaved-changes/
import { fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { expect, test, vi } from 'vitest';

import { UnsavedChangesDialog } from './unsaved-changes-dialog';
import { useUnsavedChanges } from './use-unsaved-changes';

function Screen({
  dirty,
  leave,
  onSave,
}: {
  dirty: boolean;
  leave: () => void;
  onSave?: () => void | Promise<unknown>;
}) {
  const { guard, dialogProps } = useUnsavedChanges({ dirty, onSave });
  return (
    <>
      <button onClick={() => guard(leave)}>Back</button>
      <UnsavedChangesDialog {...dialogProps} />
    </>
  );
}

test('a clean form leaves at once, without asking', async () => {
  const leave = vi.fn();
  render(<Screen dirty={false} leave={leave} />);
  await userEvent.click(screen.getByRole('button', { name: 'Back' }));
  expect(leave).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole('dialog')).toBeNull();
});

test('a changed form asks first, and Keep editing stays and returns focus to the button', async () => {
  const user = userEvent.setup();
  const leave = vi.fn();
  render(<Screen dirty leave={leave} />);
  await user.click(screen.getByRole('button', { name: 'Back' }));
  const dialog = await screen.findByRole('dialog', { name: 'Discard unsaved changes?' });
  expect(leave).not.toHaveBeenCalled();
  expect(screen.getByRole('button', { name: 'Keep editing' })).toHaveFocus();
  expect(dialog).not.toHaveAccessibleDescription();
  await user.keyboard('{Enter}');
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(leave).not.toHaveBeenCalled();
  await waitFor(() => expect(screen.getByRole('button', { name: 'Back' })).toHaveFocus());
});

test('Escape keeps editing, and Discard runs the blocked action once', async () => {
  const user = userEvent.setup();
  const leave = vi.fn();
  render(<Screen dirty leave={leave} />);
  await user.click(screen.getByRole('button', { name: 'Back' }));
  await screen.findByRole('dialog');
  await user.keyboard('{Escape}');
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(leave).not.toHaveBeenCalled();
  await user.click(screen.getByRole('button', { name: 'Back' }));
  await user.click(await screen.findByRole('button', { name: 'Discard' }));
  expect(leave).toHaveBeenCalledTimes(1);
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
});

test('Save is offered only with onSave, runs the action after the save, and stays open when the save fails', async () => {
  const user = userEvent.setup();
  const leave = vi.fn();
  const { rerender } = render(<Screen dirty leave={leave} />);
  await user.click(screen.getByRole('button', { name: 'Back' }));
  await screen.findByRole('dialog');
  expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
  await user.keyboard('{Escape}');
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

  vi.spyOn(console, 'error').mockImplementation(() => {});
  rerender(<Screen dirty leave={leave} onSave={() => Promise.reject(new Error('Offline'))} />);
  await user.click(screen.getByRole('button', { name: 'Back' }));
  await user.click(await screen.findByRole('button', { name: 'Save' }));
  await waitFor(() => expect(console.error).toHaveBeenCalled());
  expect(screen.getByRole('dialog')).toBeInTheDocument();
  expect(leave).not.toHaveBeenCalled();

  const onSave = vi.fn(() => Promise.resolve());
  rerender(<Screen dirty leave={leave} onSave={onSave} />);
  await user.click(screen.getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(leave).toHaveBeenCalledTimes(1));
  expect(onSave).toHaveBeenCalledTimes(1);
});

test('while dirty the browser is asked before the tab closes, and not once the form is clean', () => {
  const { rerender } = renderHook(({ dirty }) => useUnsavedChanges({ dirty }), {
    initialProps: { dirty: true },
  });
  const dirtyEvent = new Event('beforeunload', { cancelable: true });
  window.dispatchEvent(dirtyEvent);
  expect(dirtyEvent.defaultPrevented).toBe(true);
  rerender({ dirty: false });
  const cleanEvent = new Event('beforeunload', { cancelable: true });
  window.dispatchEvent(cleanEvent);
  expect(cleanEvent.defaultPrevented).toBe(false);
});

test('the dialog takes its labels as props', async () => {
  function Labelled() {
    const [open, setOpen] = useState(true);
    return (
      <UnsavedChangesDialog
        open={open}
        onKeepEditing={() => setOpen(false)}
        onDiscard={() => setOpen(false)}
        saving={false}
        returnFocusRef={{ current: null }}
        title="Leave this entry?"
        keepLabel="Stay"
        discardLabel="Leave"
      />
    );
  }
  render(<Labelled />);
  expect(await screen.findByRole('dialog', { name: 'Leave this entry?' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Stay' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
});
