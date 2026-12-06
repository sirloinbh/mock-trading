// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/ui/
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useState } from 'react';
import { expect, test } from 'vitest';

import { RadioCard, RadioGroup, RadioOption } from './radio-group';

function Options({ card = false, initial = 'pickup' }: { card?: boolean; initial?: string }) {
  const [value, setValue] = useState(initial);
  const Item = card ? RadioCard : RadioOption;
  return (
    <>
      <RadioGroup aria-label="Delivery" value={value} onValueChange={setValue}>
        <Item value="pickup" label="Pick up" description="Ready in an hour" />
        <Item value="post" label="Post" />
        <Item value="drone" label="Drone" disabled />
      </RadioGroup>
      <output data-testid="value">{value}</output>
    </>
  );
}

test('it is a named radio group whose options are named by their labels', () => {
  render(<Options />);
  expect(screen.getByRole('radiogroup', { name: 'Delivery' })).toBeInTheDocument();
  expect(screen.getAllByRole('radio')).toHaveLength(3);
  expect(screen.getByRole('radio', { name: /Pick up/ })).toBeChecked();
  expect(screen.getByRole('radio', { name: /Post/ })).not.toBeChecked();
});

test('clicking the label picks an option', () => {
  render(<Options />);
  fireEvent.click(screen.getByText('Post'));
  expect(screen.getByTestId('value')).toHaveTextContent('post');
  expect(screen.getByRole('radio', { name: /Post/ })).toBeChecked();
});

test('arrow keys move the choice and skip a disabled option', async () => {
  render(<Options />);
  const first = screen.getByRole('radio', { name: /Pick up/ });
  first.focus();
  fireEvent.keyDown(first, { key: 'ArrowDown' });
  await waitFor(() => expect(screen.getByTestId('value')).toHaveTextContent('post'));
  fireEvent.keyDown(screen.getByRole('radio', { name: /Post/ }), { key: 'ArrowDown' });
  await waitFor(() => expect(screen.getByTestId('value')).toHaveTextContent('pickup'));
});

test('a disabled option cannot be picked', () => {
  render(<Options />);
  expect(screen.getByRole('radio', { name: /Drone/ })).toBeDisabled();
  fireEvent.click(screen.getByText('Drone'));
  expect(screen.getByTestId('value')).toHaveTextContent('pickup');
});

test('the description is part of the option', () => {
  render(<Options />);
  expect(screen.getByText('Ready in an hour')).toBeInTheDocument();
});

test('a radio card works the same way and marks the chosen card', () => {
  const { container } = render(<Options card />);
  fireEvent.click(screen.getByText('Post'));
  expect(screen.getByTestId('value')).toHaveTextContent('post');
  const cards = container.querySelectorAll('[data-slot="radio-card"]');
  expect(cards).toHaveLength(3);
  expect(cards[1]?.querySelector('[data-state="checked"]')).not.toBeNull();
  expect(cards[0]?.querySelector('[data-state="checked"]')).toBeNull();
});
