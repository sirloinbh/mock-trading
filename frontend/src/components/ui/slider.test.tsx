// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/ui/
import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { expect, test } from 'vitest';

import { Slider } from './slider';

function One({ initial = [5] }: { initial?: number[] }) {
  const [value, setValue] = useState(initial);
  return (
    <Slider
      label="Effort"
      value={value}
      onValueChange={setValue}
      min={1}
      max={10}
      format={(v) => `${v} of 10`}
    />
  );
}

function Two() {
  const [value, setValue] = useState([20, 80]);
  return <Slider label="Price" value={value} onValueChange={setValue} format={(v) => `$${v}`} />;
}

test('a slider is one named thumb with its value as text', () => {
  render(<One />);
  const thumb = screen.getByRole('slider', { name: 'Effort' });
  expect(thumb).toHaveAttribute('aria-valuenow', '5');
  expect(thumb).toHaveAttribute('aria-valuemin', '1');
  expect(thumb).toHaveAttribute('aria-valuemax', '10');
  expect(thumb).toHaveAttribute('aria-valuetext', '5 of 10');
  expect(screen.getByRole('status')).toHaveTextContent('5 of 10');
});

test('arrow and end keys move the value', () => {
  render(<One />);
  const thumb = screen.getByRole('slider', { name: 'Effort' });
  thumb.focus();
  fireEvent.keyDown(thumb, { key: 'ArrowRight' });
  expect(thumb).toHaveAttribute('aria-valuenow', '6');
  fireEvent.keyDown(thumb, { key: 'ArrowLeft' });
  fireEvent.keyDown(thumb, { key: 'ArrowLeft' });
  expect(thumb).toHaveAttribute('aria-valuenow', '4');
  fireEvent.keyDown(thumb, { key: 'End' });
  expect(thumb).toHaveAttribute('aria-valuenow', '10');
  fireEvent.keyDown(thumb, { key: 'Home' });
  expect(thumb).toHaveAttribute('aria-valuenow', '1');
  expect(screen.getByRole('status')).toHaveTextContent('1 of 10');
});

test('two values make a range slider with a named minimum and maximum', () => {
  render(<Two />);
  const min = screen.getByRole('slider', { name: 'Price minimum' });
  const max = screen.getByRole('slider', { name: 'Price maximum' });
  expect(min).toHaveAttribute('aria-valuenow', '20');
  expect(max).toHaveAttribute('aria-valuenow', '80');
  expect(screen.getByRole('status')).toHaveTextContent('$20 to $80');
  fireEvent.keyDown(min, { key: 'ArrowRight' });
  expect(min).toHaveAttribute('aria-valuenow', '21');
  expect(screen.getByRole('status')).toHaveTextContent('$21 to $80');
});

test('the thumbs of a range cannot cross', () => {
  render(<Two />);
  const min = screen.getByRole('slider', { name: 'Price minimum' });
  fireEvent.keyDown(min, { key: 'End' });
  expect(Number(min.getAttribute('aria-valuenow'))).toBeLessThanOrEqual(80);
});

test('the value text can be hidden and a disabled slider is marked', () => {
  render(<Slider label="Effort" value={[3]} onValueChange={() => {}} showValue={false} disabled />);
  expect(screen.queryByRole('status')).toBeNull();
  expect(screen.getByRole('slider', { name: 'Effort' })).toHaveAttribute('data-disabled');
});
