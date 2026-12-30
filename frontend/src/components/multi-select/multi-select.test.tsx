// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/multi-select/
import { fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { expect, test, vi } from 'vitest';

import { MultiSelect } from './multi-select';

const OPTIONS = ['React', 'Rust', 'Go', 'TypeScript'];

function Harness({ initial = [] }: { initial?: string[] }) {
  const [value, setValue] = useState(initial);
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        document.title = 'submitted';
      }}
    >
      <MultiSelect
        aria-label="Languages"
        listLabel="Language choices"
        options={OPTIONS}
        value={value}
        onValueChange={setValue}
      />
      <output data-testid="out">{value.join('|')}</output>
    </form>
  );
}

const field = () => screen.getByRole('combobox', { name: 'Languages' });
const out = () => screen.getByTestId('out').textContent;

test('clicking the field opens a multi-select list; options toggle and the list stays open', () => {
  render(<Harness />);
  fireEvent.click(field());
  const list = screen.getByRole('listbox', { name: 'Language choices' });
  expect(list).toHaveAttribute('aria-multiselectable', 'true');
  fireEvent.click(within(list).getByRole('option', { name: 'Go' }));
  fireEvent.click(within(list).getByRole('option', { name: 'Rust' }));
  expect(out()).toBe('Go|Rust');
  expect(within(list).getByRole('option', { name: 'Go' })).toHaveAttribute('aria-selected', 'true');
  fireEvent.click(within(list).getByRole('option', { name: 'Go' }));
  expect(out()).toBe('Rust');
  expect(list).not.toHaveAttribute('hidden');
});

test('typing filters the list; arrows and Enter toggle without submitting the form', () => {
  document.title = '';
  render(<Harness />);
  fireEvent.change(field(), { target: { value: 'r' } });
  const options = screen.getAllByRole('option').map((o) => o.textContent);
  expect(options).toEqual(['React', 'Rust', 'TypeScript']);
  fireEvent.keyDown(field(), { key: 'ArrowDown' });
  fireEvent.keyDown(field(), { key: 'Enter' });
  expect(out()).toBe('Rust');
  expect(document.title).toBe('');
  expect(field()).toHaveAttribute('aria-activedescendant');
});

test('Escape closes the list and Backspace in the empty field removes the last chip', () => {
  render(<Harness initial={['Go', 'Rust']} />);
  field().focus();
  fireEvent.click(field());
  expect(field()).toHaveAttribute('aria-expanded', 'true');
  fireEvent.keyDown(window, { key: 'Escape' });
  expect(field()).toHaveAttribute('aria-expanded', 'false');
  fireEvent.keyDown(field(), { key: 'Backspace' });
  expect(out()).toBe('Go');
});

test('chosen values show as chips with their own remove buttons', () => {
  render(<Harness initial={['Go', 'Rust']} />);
  expect(screen.getByRole('list', { name: 'Selected' })).toHaveTextContent('GoRust');
  fireEvent.click(screen.getByRole('button', { name: 'Remove Go' }));
  expect(out()).toBe('Rust');
});

test('text that matches nothing shows the empty message in a status region', () => {
  render(<Harness />);
  fireEvent.change(field(), { target: { value: 'zzz' } });
  expect(screen.getByText('No matches')).toHaveAttribute('role', 'status');
});

test('the arrow keys keep the highlighted option in view, the pointer does not scroll (#372)', () => {
  // jsdom has no scrollIntoView (#372).
  const scroll = vi.fn<(this: Element, options: unknown) => void>();
  Element.prototype.scrollIntoView = scroll;
  render(<Harness />);
  fireEvent.click(field());
  for (const option of screen.getAllByRole('option')) {
    fireEvent.mouseEnter(option);
    fireEvent.mouseMove(option);
  }
  expect(scroll).not.toHaveBeenCalled();
  fireEvent.keyDown(field(), { key: 'ArrowDown' });
  expect(scroll).toHaveBeenCalledExactlyOnceWith({ block: 'nearest' });
  const active = field().getAttribute('aria-activedescendant');
  expect(scroll.mock.contexts[0]?.id).toBe(active);
});

test('removing a chip moves focus to the next chip, then the last one, then the field (#367)', () => {
  render(<Harness initial={['Go', 'Rust', 'React']} />);
  const press = (name: string) => {
    const button = screen.getByRole('button', { name });
    button.focus();
    fireEvent.click(button);
  };
  press('Remove Go');
  expect(screen.getByRole('button', { name: 'Remove Rust' })).toHaveFocus();
  press('Remove React');
  expect(screen.getByRole('button', { name: 'Remove Rust' })).toHaveFocus();
  press('Remove Rust');
  expect(field()).toHaveFocus();
});

test('a held Backspace removes no chip (#367)', () => {
  render(<Harness initial={['Go', 'Rust']} />);
  fireEvent.keyDown(field(), { key: 'Backspace', repeat: true });
  expect(out()).toBe('Go|Rust');
});
