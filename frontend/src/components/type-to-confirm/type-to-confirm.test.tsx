// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/type-to-confirm/
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test, vi } from 'vitest';

import { TypeToConfirm } from './type-to-confirm';

function Screen({ onConfirm }: { onConfirm: () => void | Promise<unknown> }) {
  return (
    <TypeToConfirm
      title="Delete Bench project?"
      expected="Bench project"
      onConfirm={onConfirm}
      trigger={<button>Delete project</button>}
    />
  );
}

test('the confirm button does nothing until the exact name is typed', async () => {
  const user = userEvent.setup();
  const onConfirm = vi.fn();
  render(<Screen onConfirm={onConfirm} />);
  await user.click(screen.getByRole('button', { name: 'Delete project' }));
  const dialog = await screen.findByRole('dialog', { name: 'Delete Bench project?' });
  expect(dialog).not.toHaveAccessibleDescription();
  const input = screen.getByLabelText('Type Bench project to confirm');
  expect(input).toHaveFocus();
  const confirm = screen.getByRole('button', { name: 'Delete' });
  expect(confirm).toHaveAttribute('aria-disabled', 'true');
  await user.click(confirm);
  await user.type(input, 'bench project');
  expect(confirm).toHaveAttribute('aria-disabled', 'true');
  await user.keyboard('{Enter}');
  expect(onConfirm).not.toHaveBeenCalled();
  await user.clear(input);
  await user.type(input, 'Bench project');
  expect(confirm).not.toHaveAttribute('aria-disabled');
  await user.click(confirm);
  expect(onConfirm).toHaveBeenCalledTimes(1);
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
});

test('Enter in the field confirms once the name matches, and spaces at the ends do not matter', async () => {
  const user = userEvent.setup();
  const onConfirm = vi.fn();
  render(<Screen onConfirm={onConfirm} />);
  await user.click(screen.getByRole('button', { name: 'Delete project' }));
  await user.type(
    await screen.findByLabelText('Type Bench project to confirm'),
    ' Bench project {Enter}',
  );
  expect(onConfirm).toHaveBeenCalledTimes(1);
});

test('Cancel and Escape close it without confirming, and the typed text is gone next time', async () => {
  const user = userEvent.setup();
  const onConfirm = vi.fn();
  render(<Screen onConfirm={onConfirm} />);
  await user.click(screen.getByRole('button', { name: 'Delete project' }));
  await user.type(await screen.findByLabelText('Type Bench project to confirm'), 'Bench');
  await user.click(screen.getByRole('button', { name: 'Cancel' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  await user.click(screen.getByRole('button', { name: 'Delete project' }));
  const input = await screen.findByLabelText('Type Bench project to confirm');
  expect(input).toHaveValue('');
  await user.keyboard('{Escape}');
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(onConfirm).not.toHaveBeenCalled();
  await waitFor(() => expect(screen.getByRole('button', { name: 'Delete project' })).toHaveFocus());
});

test('a failed action stays open, and the field is not autofilled or corrected', async () => {
  const user = userEvent.setup();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  render(<Screen onConfirm={() => Promise.reject(new Error('Server error'))} />);
  await user.click(screen.getByRole('button', { name: 'Delete project' }));
  const input = await screen.findByLabelText('Type Bench project to confirm');
  expect(input).toHaveAttribute('autocomplete', 'off');
  expect(input).toHaveAttribute('spellcheck', 'false');
  await user.type(input, 'Bench project');
  await user.click(screen.getByRole('button', { name: 'Delete' }));
  await waitFor(() => expect(console.error).toHaveBeenCalled());
  expect(screen.getByRole('dialog', { name: 'Delete Bench project?' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Delete' })).not.toHaveAttribute('aria-busy');
});
