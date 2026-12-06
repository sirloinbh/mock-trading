// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/ai-chat/
import { fireEvent, render, screen } from '@testing-library/react';
import { expect, test, vi } from 'vitest';

import { ChatInterface } from './chat-interface';
import { PromptInput } from './prompt-input';
import { StreamingText } from './streaming-text';
import { ThinkingIndicator } from './thinking-indicator';

test('ThinkingIndicator is a status region with visible words', () => {
  render(<ThinkingIndicator />);
  expect(screen.getByRole('status')).toHaveTextContent('Thinking');
});

test('StreamingText marks itself busy with a caret only while streaming', () => {
  const { container, rerender } = render(<StreamingText text="Hello" streaming />);
  expect(screen.getByText('Hello')).toHaveAttribute('aria-busy', 'true');
  expect(container.querySelector('[data-slot="streaming-caret"]')).not.toBeNull();
  rerender(<StreamingText text="Hello there" />);
  expect(screen.getByText('Hello there')).toHaveAttribute('aria-busy', 'false');
  expect(container.querySelector('[data-slot="streaming-caret"]')).toBeNull();
});

test('PromptInput sends on Enter, adds a line on Shift+Enter, ignores empty text and IME composing', () => {
  const onSubmit = vi.fn();
  render(<PromptInput onSubmit={onSubmit} />);
  const box = screen.getByRole('textbox', { name: 'Message' });
  fireEvent.keyDown(box, { key: 'Enter' });
  expect(onSubmit).not.toHaveBeenCalled();
  fireEvent.change(box, { target: { value: 'Hi' } });
  fireEvent.keyDown(box, { key: 'Enter', shiftKey: true });
  expect(onSubmit).not.toHaveBeenCalled();
  fireEvent.keyDown(box, { key: 'Enter', isComposing: true });
  expect(onSubmit).not.toHaveBeenCalled();
  fireEvent.keyDown(box, { key: 'Enter' });
  expect(onSubmit).toHaveBeenCalledWith('Hi');
  expect(box).toHaveValue('');
});

test('PromptInput turns Send into Stop while busy', () => {
  const onSubmit = vi.fn();
  const onStop = vi.fn();
  render(<PromptInput onSubmit={onSubmit} busy onStop={onStop} value="x" />);
  expect(screen.queryByRole('button', { name: 'Send' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Stop' }));
  expect(onStop).toHaveBeenCalledOnce();
  expect(onSubmit).not.toHaveBeenCalled();
});

test('ChatInterface is a named log with sender names, a caret on the last answer and a thinking state', () => {
  const messages = [
    { id: 1, role: 'user' as const, text: 'What did I spend?' },
    { id: 2, role: 'assistant' as const, text: 'Looking' },
  ];
  const { container, rerender } = render(<ChatInterface messages={messages} status="streaming" />);
  const log = screen.getByRole('log', { name: 'Conversation' });
  expect(log).toHaveTextContent('You');
  expect(log).toHaveTextContent('Assistant');
  expect(container.querySelectorAll('[data-slot="streaming-caret"]')).toHaveLength(1);
  rerender(<ChatInterface messages={messages.slice(0, 1)} status="thinking" />);
  expect(screen.getByRole('status')).toHaveTextContent('Thinking');
  rerender(<ChatInterface messages={[]} empty={<p>Ask a question</p>} />);
  expect(screen.getByText('Ask a question')).toBeInTheDocument();
});

test('the owner message keeps the readable text colour of its bubble', () => {
  render(<ChatInterface messages={[{ id: 1, role: 'user', text: 'Hi' }]} />);
  expect(screen.getByText('Hi')).toHaveClass('text-primary-foreground!');
});
