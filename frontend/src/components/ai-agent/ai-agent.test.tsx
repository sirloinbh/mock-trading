// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/ai-agent/
import { fireEvent, render, screen } from '@testing-library/react';
import { expect, test, vi } from 'vitest';

import { AgentSteps } from './agent-steps';
import { ToolApproval } from './tool-approval';

const steps = [
  { id: 1, label: 'Read this week entries', status: 'done' as const, detail: '12 entries' },
  { id: 2, label: 'Add a food entry', status: 'running' as const },
  { id: 3, label: 'Update the budget', status: 'pending' as const },
  { id: 4, label: 'Delete old drafts', status: 'refused' as const },
];

test('AgentSteps is a named list that gives every state in words and counts the finished steps', () => {
  render(<AgentSteps steps={steps} />);
  const list = screen.getByRole('list', { name: 'Steps' });
  expect(list.querySelectorAll('li')).toHaveLength(4);
  expect(list).toHaveTextContent('Read this week entries · Done');
  expect(list).toHaveTextContent('Add a food entry · Running');
  expect(list).toHaveTextContent('Update the budget · Waiting');
  expect(list).toHaveTextContent('Delete old drafts · Refused');
  expect(screen.getByRole('status')).toHaveTextContent('1 of 4 steps done');
});

test('AgentSteps counts a single step in the singular and marks a failure', () => {
  render(<AgentSteps steps={[{ id: 1, label: 'Save', status: 'failed' }]} />);
  expect(screen.getByRole('status')).toHaveTextContent('0 of 1 step done');
  expect(screen.getByRole('listitem')).toHaveTextContent('Save · Failed');
});

test('ToolApproval names the tool, lists what changes, focuses Allow and reports both answers', () => {
  const onApprove = vi.fn();
  const onRefuse = vi.fn();
  render(
    <ToolApproval
      app="Money ledger"
      tool="add_entry"
      summary="Add a 12 USD food entry for today."
      changes={[
        { label: 'Amount', value: '12 USD' },
        { label: 'Category', value: 'Food' },
      ]}
      onApprove={onApprove}
      onRefuse={onRefuse}
    />,
  );
  expect(screen.getByRole('region', { name: 'Money ledger: add_entry' })).toBeInTheDocument();
  expect(screen.getByText('Amount')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Allow' })).toHaveFocus();
  expect(screen.getByRole('group', { name: 'Confirm add_entry' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Refuse' }));
  expect(onRefuse).toHaveBeenCalledOnce();
  fireEvent.click(screen.getByRole('button', { name: 'Allow' }));
  expect(onApprove).toHaveBeenCalledOnce();
});

test('ToolApproval drops the buttons after the answer and says what was decided', () => {
  const { rerender } = render(
    <ToolApproval tool="delete_entry" summary="Delete one entry." status="approved" />,
  );
  expect(screen.queryByRole('button')).toBeNull();
  expect(screen.getByRole('status')).toHaveTextContent('Allowed');
  rerender(<ToolApproval tool="delete_entry" summary="Delete one entry." status="refused" />);
  expect(screen.getByRole('status')).toHaveTextContent('Refused');
});

test('ToolApproval can use custom button words and skip the autofocus', () => {
  render(
    <ToolApproval
      tool="delete_entry"
      summary="Delete one entry."
      destructive
      approveLabel="Delete"
      autoFocus={false}
    />,
  );
  expect(screen.getByRole('button', { name: 'Delete' })).not.toHaveFocus();
});

test('a destructive ToolApproval starts on Refuse, not on the approve button (#373)', () => {
  render(
    <ToolApproval
      tool="delete_entry"
      summary="Delete one entry."
      destructive
      approveLabel="Delete"
    />,
  );
  expect(screen.getByRole('button', { name: 'Refuse' })).toHaveFocus();
});

test('ToolApproval leaves focus in a field the person types in and announces the request (#373)', () => {
  const view = (asking: boolean) => (
    <>
      <textarea aria-label="Message" />
      {asking ? <ToolApproval tool="add_entry" summary="Add a food entry." /> : null}
    </>
  );
  const { rerender } = render(view(false));
  screen.getByRole('textbox', { name: 'Message' }).focus();
  rerender(view(true));
  expect(screen.getByRole('textbox', { name: 'Message' })).toHaveFocus();
  expect(screen.getByRole('alert')).toHaveTextContent('Approval needed: Add a food entry.');
});
