import { render, screen } from '@testing-library/react';
import { useRef } from 'react';
import { expect, test } from 'vitest';

import { useRefocus } from './use-refocus';

function Probe({ ready, mark }: { ready: unknown; mark: boolean }) {
  const field = useRef<HTMLInputElement>(null);
  const refocus = useRefocus(ready, () => field.current);
  if (mark) refocus.mark();
  return (
    <>
      <input aria-label="amount" ref={field} />
      <button type="button">other</button>
    </>
  );
}

test('focus goes to the target after the reload when the focus was lost', () => {
  const { rerender } = render(<Probe ready={undefined} mark />);
  expect(screen.getByLabelText('amount')).not.toHaveFocus();
  rerender(<Probe ready={{}} mark={false} />);
  expect(screen.getByLabelText('amount')).toHaveFocus();
});

test('focus the user moved to is left alone', () => {
  const { rerender } = render(<Probe ready={undefined} mark />);
  screen.getByRole('button', { name: 'other' }).focus();
  rerender(<Probe ready={{}} mark={false} />);
  expect(screen.getByRole('button', { name: 'other' })).toHaveFocus();
});

test('nothing moves without a mark', () => {
  const { rerender } = render(<Probe ready={undefined} mark={false} />);
  rerender(<Probe ready={{}} mark={false} />);
  expect(screen.getByLabelText('amount')).not.toHaveFocus();
});
