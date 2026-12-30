// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/ui/
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef, useState } from 'react';
import { expect, test } from 'vitest';

import { MaskedInput } from './masked-input';

function Harness({ initial = '', ...props }: { initial?: string } & Partial<React.ComponentProps<typeof MaskedInput>>) {
  const [value, setValue] = useState(initial);
  return (
    <>
      <MaskedInput label="Amount" value={value} onValueChange={setValue} {...props} />
      <output data-testid="raw">{value}</output>
    </>
  );
}

const field = () => screen.getByLabelText<HTMLInputElement>('Amount');
const type = (text: string) => fireEvent.change(field(), { target: { value: text } });

test('it shows the grouped value and keeps the raw one', () => {
  render(<Harness initial="1234567" />);
  expect(field()).toHaveValue('1,234,567');
  type('12,345,678');
  expect(field()).toHaveValue('12,345,678');
  expect(screen.getByTestId('raw')).toHaveTextContent('12345678');
});

test('pasted text with a currency sign or a unit keeps only the number', () => {
  render(<Harness />);
  type('₩1,200 KRW');
  expect(screen.getByTestId('raw')).toHaveTextContent('1200');
  expect(field()).toHaveValue('1,200');
});

test('letters are dropped and a clear empties the value', () => {
  render(<Harness initial="5" />);
  type('5abc');
  expect(screen.getByTestId('raw')).toHaveTextContent('5');
  type('');
  expect(screen.getByTestId('raw')).toHaveTextContent('');
  expect(field()).toHaveValue('');
});

test('decimals allow a dot and a trailing dot stays while typing', () => {
  render(<Harness decimals={1} />);
  type('72.');
  expect(field()).toHaveValue('72.');
  type('72.56');
  expect(screen.getByTestId('raw')).toHaveTextContent('72.5');
  expect(field()).toHaveAttribute('inputmode', 'decimal');
});

test('whole numbers use the numeric keypad, and pasted decimals are cut off (#355)', async () => {
  const user = userEvent.setup();
  render(<Harness />);
  expect(field()).toHaveAttribute('inputmode', 'numeric');
  await user.click(field());
  await user.paste('₩12,500.00');
  expect(screen.getByTestId('raw')).toHaveTextContent(/^12500$/);
  expect(field()).toHaveValue('12,500');
});

test('a dot typed inside a whole number is refused and keeps every digit (#355)', async () => {
  const user = userEvent.setup();
  render(<Harness initial="12345" />);
  await user.click(field());
  field().setSelectionRange(2, 2);
  await user.keyboard('.');
  expect(field()).toHaveValue('12,345');
});

test('a ref passed to MaskedInput gets the input, as an object or a function (#355)', () => {
  const object = createRef<HTMLInputElement>();
  const { rerender } = render(<Harness ref={object} />);
  expect(object.current).toBe(field());
  let node: HTMLInputElement | null = null;
  rerender(<Harness ref={(element) => { node = element; }} />);
  expect(node).toBe(field());
});

test('a negative sign is kept only when allowed', () => {
  const { unmount } = render(<Harness allowNegative />);
  type('-1500');
  expect(field()).toHaveValue('-1,500');
  unmount();
  render(<Harness />);
  type('-1500');
  expect(field()).toHaveValue('1,500');
});

test('the unit is read after the label and the prefix is decoration only', () => {
  render(<Harness unit="KRW" prefix="₩" initial="1000" />);
  expect(field()).toHaveAccessibleDescription('KRW');
  expect(screen.getByText('₩')).toHaveAttribute('aria-hidden', 'true');
});

test('the caret stays on the same digit when a separator appears', () => {
  render(<Harness initial="123" />);
  const input = field();
  input.focus();
  input.setSelectionRange(4, 4);
  fireEvent.change(input, { target: { value: '1234', selectionStart: 4 } });
  expect(input).toHaveValue('1,234');
  expect(input.selectionStart).toBe(5);
});
