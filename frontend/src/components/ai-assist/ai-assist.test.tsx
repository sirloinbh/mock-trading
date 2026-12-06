// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/ai-assist/
import { fireEvent, render, screen } from '@testing-library/react';
import { expect, test, vi } from 'vitest';

import { ContextPills } from './context-pills';
import { RegenerateResponse } from './regenerate-response';
import { ResponseFeedback } from './response-feedback';
import { SuggestedPrompts } from './suggested-prompts';

test('SuggestedPrompts is a named group of buttons that report the chosen question', () => {
  const onSelect = vi.fn();
  render(
    <SuggestedPrompts
      prompts={['What did I spend today?', 'Show this week']}
      onSelect={onSelect}
    />,
  );
  const group = screen.getByRole('group', { name: 'Suggested questions' });
  expect(group.querySelectorAll('button')).toHaveLength(2);
  fireEvent.click(screen.getByRole('button', { name: 'Show this week' }));
  expect(onSelect).toHaveBeenCalledWith('Show this week');
});

test('ContextPills lists the context and only removable pills get a named remove button', () => {
  const onRemove = vi.fn();
  render(
    <ContextPills
      items={[
        { id: 1, label: 'Money ledger' },
        { id: 2, label: 'This month', onRemove },
      ]}
    />,
  );
  expect(screen.getByRole('list', { name: 'Context' }).querySelectorAll('li')).toHaveLength(2);
  expect(screen.queryByRole('button', { name: 'Remove Money ledger' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Remove This month' }));
  expect(onRemove).toHaveBeenCalledOnce();
});

test('ContextPills renders nothing without items', () => {
  const { container } = render(<ContextPills items={[]} />);
  expect(container).toBeEmptyDOMElement();
});

test('ResponseFeedback announces the choice with aria-pressed and clears it on a second press', () => {
  const onChange = vi.fn();
  const { rerender } = render(<ResponseFeedback onChange={onChange} />);
  const up = screen.getByRole('button', { name: 'Good answer' });
  const down = screen.getByRole('button', { name: 'Bad answer' });
  expect(up).toHaveAttribute('aria-pressed', 'false');
  fireEvent.click(down);
  expect(onChange).toHaveBeenLastCalledWith('down');
  rerender(<ResponseFeedback value="down" onChange={onChange} />);
  expect(down).toHaveAttribute('aria-pressed', 'true');
  expect(up).toHaveAttribute('aria-pressed', 'false');
  fireEvent.click(down);
  expect(onChange).toHaveBeenLastCalledWith(null);
  fireEvent.click(up);
  expect(onChange).toHaveBeenLastCalledWith('up');
});

test('RegenerateResponse asks once and ignores presses while busy', () => {
  const onRegenerate = vi.fn();
  const { rerender } = render(<RegenerateResponse onRegenerate={onRegenerate} />);
  fireEvent.click(screen.getByRole('button', { name: 'Regenerate' }));
  expect(onRegenerate).toHaveBeenCalledOnce();
  rerender(<RegenerateResponse onRegenerate={onRegenerate} busy />);
  const busy = screen.getByRole('button', { name: 'Regenerating' });
  expect(busy).toHaveAttribute('aria-disabled', 'true');
  fireEvent.click(busy);
  expect(onRegenerate).toHaveBeenCalledOnce();
});
