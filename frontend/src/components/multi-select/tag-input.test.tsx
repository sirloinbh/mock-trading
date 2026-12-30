// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/multi-select/
import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { expect, test, vi } from 'vitest';

import { TagInput } from './tag-input';

function Harness({ initial = [], maxTags }: { initial?: string[]; maxTags?: number }) {
  const [tags, setTags] = useState(initial);
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        document.title = 'submitted';
      }}
    >
      <TagInput aria-label="Topics" value={tags} onValueChange={setTags} maxTags={maxTags} />
      <output data-testid="out">{tags.join('|')}</output>
    </form>
  );
}

const field = () => screen.getByRole('textbox', { name: 'Topics' });
const out = () => screen.getByTestId('out').textContent;

test('Enter adds a tag without submitting the form, and the field clears', () => {
  document.title = '';
  render(<Harness />);
  fireEvent.change(field(), { target: { value: 'react' } });
  fireEvent.keyDown(field(), { key: 'Enter' });
  expect(out()).toBe('react');
  expect(field()).toHaveValue('');
  expect(document.title).toBe('');
});

test('a comma ends a tag, and pasted text with commas becomes several', () => {
  render(<Harness />);
  fireEvent.change(field(), { target: { value: 'a, b ,c' } });
  expect(out()).toBe('a|b|c');
});

test('blank and duplicate tags (ignoring case) are skipped', () => {
  render(<Harness initial={['React']} />);
  fireEvent.change(field(), { target: { value: 'react' } });
  fireEvent.keyDown(field(), { key: 'Enter' });
  fireEvent.keyDown(field(), { key: 'Enter' });
  expect(out()).toBe('React');
});

test('Backspace in the empty field removes the last tag; a chip button removes its own', () => {
  render(<Harness initial={['a', 'b', 'c']} />);
  fireEvent.keyDown(field(), { key: 'Backspace' });
  expect(out()).toBe('a|b');
  fireEvent.click(screen.getByRole('button', { name: 'Remove a' }));
  expect(out()).toBe('b');
});

test('leaving the field adds the text that was typed', () => {
  render(<Harness />);
  fireEvent.change(field(), { target: { value: 'draft' } });
  fireEvent.blur(field());
  expect(out()).toBe('draft');
});

test('at the limit the field keeps focus, takes no text and says why (#367)', () => {
  render(<Harness initial={['a']} maxTags={2} />);
  const status = screen.getByText('', { selector: '[role="status"]:not(output)' });
  field().focus();
  fireEvent.change(field(), { target: { value: 'b' } });
  fireEvent.keyDown(field(), { key: 'Enter' });
  expect(field()).toHaveFocus();
  expect(field()).toHaveAttribute('readonly');
  expect(status).toHaveTextContent('Limit of 2 tags reached');
  fireEvent.keyDown(field(), { key: 'Backspace' });
  expect(out()).toBe('a');
  expect(field()).not.toHaveAttribute('readonly');
  expect(status).toBeEmptyDOMElement();
});

test('the tag list is named and onValueChange gets a new array', () => {
  const onValueChange = vi.fn();
  render(<TagInput aria-label="Topics" value={['x']} onValueChange={onValueChange} />);
  expect(screen.getByRole('list', { name: 'Tags' })).toHaveTextContent('x');
  fireEvent.click(screen.getByRole('button', { name: 'Remove x' }));
  expect(onValueChange).toHaveBeenCalledWith([]);
});

test('removing a chip moves focus to the next chip, then the last one, then the field (#367)', () => {
  render(<Harness initial={['a', 'b', 'c']} />);
  const press = (name: string) => {
    const button = screen.getByRole('button', { name });
    button.focus();
    fireEvent.click(button);
  };
  press('Remove a');
  expect(screen.getByRole('button', { name: 'Remove b' })).toHaveFocus();
  press('Remove c');
  expect(screen.getByRole('button', { name: 'Remove b' })).toHaveFocus();
  press('Remove b');
  expect(field()).toHaveFocus();
});

test('a held Backspace removes no chip (#367)', () => {
  render(<Harness initial={['a', 'b']} />);
  fireEvent.keyDown(field(), { key: 'Backspace', repeat: true });
  expect(out()).toBe('a|b');
});
