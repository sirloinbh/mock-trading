// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/inline-edit/
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test, vi } from 'vitest';

import { Dialog, DialogContent, DialogTitle } from '../ui/dialog';
import { AutosaveIndicator } from './autosave-indicator';
import { InlineEdit } from './inline-edit';

const open = () => fireEvent.click(screen.getByRole('button', { name: 'Edit Name' }));

test('the value reads as text on a button, and pressing it opens the field with the value', () => {
  render(<InlineEdit label="Name" value="Bench press" onSave={() => {}} />);
  expect(screen.getByRole('button', { name: 'Edit Name' })).toHaveTextContent('Bench press');
  open();
  expect(screen.getByRole('textbox', { name: 'Name' })).toHaveValue('Bench press');
});

test('an empty value shows the placeholder', () => {
  render(<InlineEdit label="Name" value="" placeholder="Add a name" onSave={() => {}} />);
  expect(screen.getByRole('button', { name: 'Edit Name' })).toHaveTextContent('Add a name');
});

test('Enter saves the trimmed value, says Saved, and returns focus to the button', async () => {
  const onSave = vi.fn();
  render(<InlineEdit label="Name" value="Squat" onSave={onSave} />);
  open();
  const field = screen.getByRole('textbox', { name: 'Name' });
  await userEvent.clear(field);
  await userEvent.type(field, '  Front squat {Enter}');
  expect(onSave).toHaveBeenCalledWith('Front squat');
  expect(screen.getByRole('status')).toHaveTextContent('Saved');
  await waitFor(() => expect(screen.getByRole('button', { name: 'Edit Name' })).toHaveFocus());
});

test('leaving the field saves, and an unchanged value sends nothing', () => {
  const onSave = vi.fn();
  render(<InlineEdit label="Name" value="Squat" onSave={onSave} />);
  open();
  fireEvent.blur(screen.getByRole('textbox', { name: 'Name' }));
  expect(onSave).not.toHaveBeenCalled();
  expect(screen.getByRole('button', { name: 'Edit Name' })).toBeInTheDocument();
  open();
  const field = screen.getByRole('textbox', { name: 'Name' });
  fireEvent.change(field, { target: { value: 'Deadlift' } });
  fireEvent.blur(field);
  expect(onSave).toHaveBeenCalledWith('Deadlift');
});

test('Escape puts the old value back and does not save, even though the field then loses focus', () => {
  const onSave = vi.fn();
  render(<InlineEdit label="Name" value="Squat" onSave={onSave} />);
  open();
  const field = screen.getByRole('textbox', { name: 'Name' });
  fireEvent.change(field, { target: { value: 'Deadlift' } });
  fireEvent.keyDown(field, { key: 'Escape' });
  fireEvent.blur(field);
  expect(onSave).not.toHaveBeenCalled();
  expect(screen.getByRole('button', { name: 'Edit Name' })).toHaveTextContent('Squat');
});

// Two frames: the component moves focus in the next one, so a wrong move has happened by then.
const frames = () =>
  act(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
  );

function renderWithNext(onSave: (value: string) => void | Promise<unknown>) {
  render(
    <>
      <InlineEdit label="Name" value="Squat" onSave={onSave} />
      <input aria-label="Next" />
    </>,
  );
  open();
  return screen.getByRole('textbox', { name: 'Next' });
}

test('after leaving by Tab or a click the next field keeps focus, saved or unchanged (#371)', async () => {
  const user = userEvent.setup();
  const onSave = vi.fn();
  const next = renderWithNext(onSave);
  await user.tab();
  await frames();
  expect(next).toHaveFocus();
  expect(onSave).not.toHaveBeenCalled();

  open();
  await user.type(screen.getByRole('textbox', { name: 'Name' }), ' rack');
  await user.click(next);
  await frames();
  expect(onSave).toHaveBeenCalledWith('Squat rack');
  expect(next).toHaveFocus();
});

test.each(['Tab', 'Enter'])(
  'an async save started by %s does not take focus from the field the person moved to (#371)',
  async (key) => {
    const user = userEvent.setup();
    let finish!: () => void;
    const next = renderWithNext(() => new Promise<void>((resolve) => (finish = resolve)));
    await user.type(screen.getByRole('textbox', { name: 'Name' }), ` rack{${key}}`);
    await user.click(next);
    finish();
    await screen.findByText('Saved');
    await frames();
    expect(next).toHaveFocus();
  },
);

test('Escape, and Enter inside a dialog that traps focus, return focus to the edit button (#371)', async () => {
  const user = userEvent.setup();
  render(
    <Dialog open>
      <DialogContent aria-describedby={undefined}>
        <DialogTitle>Exercise</DialogTitle>
        <InlineEdit label="Name" value="Squat" onSave={() => {}} />
      </DialogContent>
    </Dialog>,
  );
  for (const key of ['{Escape}', ' rack{Enter}']) {
    open();
    await user.type(screen.getByRole('textbox', { name: 'Name' }), key);
    await waitFor(() => expect(screen.getByRole('button', { name: 'Edit Name' })).toHaveFocus());
  }
});

test('validate keeps the field open with the message, linked to the field', () => {
  const onSave = vi.fn();
  render(
    <InlineEdit
      label="Name"
      value="Squat"
      onSave={onSave}
      validate={(v) => (v === '' ? 'Enter a name' : undefined)}
    />,
  );
  open();
  const field = screen.getByRole('textbox', { name: 'Name' });
  fireEvent.change(field, { target: { value: '  ' } });
  fireEvent.keyDown(field, { key: 'Enter' });
  expect(screen.getByRole('alert')).toHaveTextContent('Enter a name');
  expect(field).toHaveAttribute('aria-invalid', 'true');
  expect(field).toHaveAccessibleDescription('Enter a name');
  expect(onSave).not.toHaveBeenCalled();
});

test('an async save shows Saving, then Saved', async () => {
  let finish!: () => void;
  const onSave = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)));
  render(<InlineEdit label="Name" value="Squat" onSave={onSave} />);
  open();
  const field = screen.getByRole('textbox', { name: 'Name' });
  fireEvent.change(field, { target: { value: 'Deadlift' } });
  fireEvent.keyDown(field, { key: 'Enter' });
  expect(screen.getByText('Saving')).toBeInTheDocument();
  expect(field).toBeDisabled();
  finish();
  await waitFor(() => expect(screen.getByText('Saved')).toBeInTheDocument());
});

test('a failed save keeps the field open with Could not save and a Retry that saves again', async () => {
  const onSave = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValue(undefined);
  vi.spyOn(console, 'error').mockImplementation(() => {});
  render(<InlineEdit label="Name" value="Squat" onSave={onSave} />);
  open();
  const field = screen.getByRole('textbox', { name: 'Name' });
  fireEvent.change(field, { target: { value: 'Deadlift' } });
  fireEvent.keyDown(field, { key: 'Enter' });
  expect(await screen.findByText('Could not save')).toBeInTheDocument();
  expect(screen.getByRole('textbox', { name: 'Name' })).toHaveValue('Deadlift');
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  await waitFor(() => expect(onSave).toHaveBeenCalledTimes(2));
  await waitFor(() => expect(screen.getByText('Saved')).toBeInTheDocument());
});

test('the indicator is an always present polite status; idle is empty and Retry only shows on error', () => {
  const { rerender } = render(<AutosaveIndicator status="idle" />);
  expect(screen.getByRole('status')).toBeEmptyDOMElement();
  rerender(<AutosaveIndicator status="error" />);
  expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull();
  rerender(<AutosaveIndicator status="error" onRetry={() => {}} />);
  expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
});
