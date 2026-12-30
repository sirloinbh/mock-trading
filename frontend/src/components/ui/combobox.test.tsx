// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/ui/
import { fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { expect, test, vi } from 'vitest';

import { SearchTermHighlight } from '../search-assist/search-term-highlight';
import { Combobox } from './combobox';
import { type ComboboxGroup, filterComboboxGroups } from './combobox-filter';
import { Label } from './label';

const GROUPS: ComboboxGroup[] = [
  { label: 'Recently used', options: ['Bench press', 'Squat'] },
  { label: 'Frequently used', options: ['Deadlift', 'Bench dip'] },
];

function Exercise({ options = GROUPS, onSubmit = () => {}, emptyMessage }: { options?: readonly string[] | readonly ComboboxGroup[]; onSubmit?: () => void; emptyMessage?: string }) {
  const [value, setValue] = useState('');
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
    >
      <Label htmlFor="exercise">Exercise</Label>
      <Combobox id="exercise" value={value} onValueChange={setValue} options={options} listLabel="Suggestions" emptyMessage={emptyMessage} />
    </form>
  );
}

const field = () => screen.getByRole('combobox', { name: 'Exercise' });

test('the field is a named combobox that points at its list', () => {
  render(<Exercise />);
  expect(field()).toHaveAttribute('aria-expanded', 'false');
  expect(field()).toHaveAttribute('aria-controls', 'exercise-listbox');
  expect(field()).toHaveAttribute('autocomplete', 'off');
});

test('typing filters the options, ignoring spaces and letter case, under their group titles', () => {
  render(<Exercise />);
  fireEvent.change(field(), { target: { value: 'BENCH' } });
  expect(field()).toHaveAttribute('aria-expanded', 'true');
  const list = screen.getByRole('listbox', { name: 'Suggestions' });
  expect(within(list).getAllByRole('option').map((o) => o.textContent)).toEqual(['Bench press', 'Bench dip']);
  expect(within(list).getByRole('group', { name: 'Recently used' })).toContainElement(screen.getByRole('option', { name: 'Bench press' }));
  expect(within(list).getByRole('group', { name: 'Frequently used' })).toContainElement(screen.getByRole('option', { name: 'Bench dip' }));
});

test('arrow keys move across groups, Enter picks without submitting the form', () => {
  const onSubmit = vi.fn();
  render(<Exercise onSubmit={onSubmit} />);
  fireEvent.keyDown(field(), { key: 'ArrowDown' });
  expect(field()).toHaveAttribute('aria-activedescendant', 'exercise-listbox-0');
  fireEvent.keyDown(field(), { key: 'ArrowDown' });
  fireEvent.keyDown(field(), { key: 'ArrowDown' });
  expect(screen.getByRole('option', { name: 'Deadlift' })).toHaveAttribute('aria-selected', 'true');
  fireEvent.keyDown(field(), { key: 'ArrowUp' });
  fireEvent.keyDown(field(), { key: 'Enter' });
  expect(field()).toHaveValue('Squat');
  expect(field()).toHaveAttribute('aria-expanded', 'false');
  expect(onSubmit).not.toHaveBeenCalled();
});

test('Esc closes the list, and free text stays as typed', () => {
  render(<Exercise options={['Bench press', 'Squat']} />);
  field().focus();
  fireEvent.change(field(), { target: { value: 'Pull' } });
  expect(field()).toHaveAttribute('aria-expanded', 'false');
  fireEvent.change(field(), { target: { value: 'S' } });
  expect(field()).toHaveAttribute('aria-expanded', 'true');
  fireEvent.keyDown(field(), { key: 'Escape' });
  expect(field()).toHaveAttribute('aria-expanded', 'false');
  expect(field()).toHaveValue('S');
});

test('a click picks an option, and leaving the field closes the list', () => {
  render(<Exercise />);
  fireEvent.click(field());
  fireEvent.click(screen.getByRole('option', { name: 'Deadlift' }));
  expect(field()).toHaveValue('Deadlift');
  fireEvent.change(field(), { target: { value: 'Bench' } });
  expect(field()).toHaveAttribute('aria-expanded', 'true');
  fireEvent.blur(field());
  expect(field()).toHaveAttribute('aria-expanded', 'false');
});

test('the empty message is announced only when the typed text matches nothing', () => {
  render(<Exercise emptyMessage="No match. It is saved as a new name." />);
  const status = screen.getByRole('status');
  fireEvent.change(field(), { target: { value: 'Squ' } });
  expect(status).toBeEmptyDOMElement();
  fireEvent.change(field(), { target: { value: 'Pull-up' } });
  expect(status).toHaveTextContent('No match. It is saved as a new name.');
  fireEvent.blur(field());
  expect(status).toBeEmptyDOMElement();
});

test('options are 40px tall, 48px on touch screens', () => {
  render(<Exercise />);
  fireEvent.click(field());
  expect(screen.getByRole('option', { name: 'Squat' })).toHaveClass('min-h-10', 'pointer-coarse:min-h-12');
});

test('filterComboboxGroups caps the total, drops empty groups, and hides the exact value', () => {
  const many = [{ label: 'A', options: ['a1', 'a2', 'a3'] }, { label: 'B', options: ['b1', 'b2'] }, { label: 'C', options: ['c1'] }];
  expect(filterComboboxGroups(many, '', 4)).toEqual([{ label: 'A', options: ['a1', 'a2', 'a3'] }, { label: 'B', options: ['b1'] }]);
  expect(filterComboboxGroups(GROUPS, 'Squat')).toEqual([]);
  expect(filterComboboxGroups(GROUPS, 'dead lift')).toEqual([{ label: 'Frequently used', options: ['Deadlift'] }]);
});

test('Enter never picks an option that vanished when the list shrank under the highlight', () => {
  const onValueChange = vi.fn();
  const { rerender } = render(<Combobox value="" onValueChange={onValueChange} options={['Bench press', 'Squat', 'Deadlift']} listLabel="Suggestions" aria-label="Exercise" />);
  const input = screen.getByRole('combobox', { name: 'Exercise' });
  fireEvent.keyDown(input, { key: 'ArrowDown' });
  fireEvent.keyDown(input, { key: 'ArrowDown' });
  fireEvent.keyDown(input, { key: 'ArrowDown' });
  expect(input).toHaveAttribute('aria-activedescendant', expect.stringMatching(/-2$/));
  rerender(<Combobox value="" onValueChange={onValueChange} options={['Bench press']} listLabel="Suggestions" aria-label="Exercise" />);
  expect(input).not.toHaveAttribute('aria-activedescendant');
  fireEvent.keyDown(input, { key: 'Enter' });
  expect(onValueChange).not.toHaveBeenCalled();
});

test('renderOption draws each option, and the option keeps its plain text as its name (#281)', () => {
  function Highlighted() {
    const [value, setValue] = useState('');
    return (
      <Combobox
        aria-label="Food"
        value={value}
        onValueChange={setValue}
        options={['Greek yogurt', 'Green tea']}
        listLabel="Suggestions"
        renderOption={(option, { query, active }) => (
          <span data-active={active}>
            <SearchTermHighlight text={option} query={query} />
            <small> 100 kcal</small>
          </span>
        )}
      />
    );
  }
  render(<Highlighted />);
  const field = screen.getByRole('combobox', { name: 'Food' });
  fireEvent.change(field, { target: { value: 'gre' } });
  const option = screen.getByRole('option', { name: 'Greek yogurt' });
  expect(within(option).getByText('Gre', { selector: 'mark' })).toBeInTheDocument();
  expect(option).toHaveTextContent('Greek yogurt 100 kcal');
  fireEvent.keyDown(field, { key: 'ArrowDown' });
  expect(field).toHaveAttribute('aria-activedescendant', option.id);
  expect(option.querySelector('[data-active="true"]')).not.toBeNull();
  fireEvent.keyDown(field, { key: 'Enter' });
  expect(field).toHaveValue('Greek yogurt');
});

test('the arrow keys keep the highlighted option in view, the pointer does not scroll (#372)', () => {
  // jsdom has no scrollIntoView (#372).
  const scroll = vi.fn<(this: Element, options: unknown) => void>();
  Element.prototype.scrollIntoView = scroll;
  render(<Exercise />);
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
