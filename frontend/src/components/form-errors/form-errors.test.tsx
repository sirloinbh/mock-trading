// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/form-errors/
import { fireEvent, render, renderHook, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { act, useState } from 'react';
import { expect, test } from 'vitest';

import { FieldError } from '../ui/field';
import { Input } from '../ui/input';
import { ErrorSummary, type SummaryError } from './error-summary';
import { useInlineValidation } from './use-inline-validation';

const required = (value: string) => (value.trim() ? undefined : 'Enter a name');

test('the error shows after the first blur, follows the value, and clears when it is fixed', () => {
  const { result, rerender } = renderHook(
    ({ value }) => useInlineValidation({ name: 'name', value, validate: required }),
    { initialProps: { value: '' } },
  );
  expect(result.current.error).toBeUndefined();
  expect(result.current.fieldProps).not.toHaveProperty('aria-invalid');
  act(() => result.current.fieldProps.onBlur());
  expect(result.current.error).toBe('Enter a name');
  expect(result.current.fieldProps['aria-invalid']).toBe(true);
  expect(result.current.fieldProps['aria-describedby']).toBe('issue-name');
  rerender({ value: 'Ada' });
  expect(result.current.error).toBeUndefined();
  rerender({ value: '' });
  expect(result.current.error).toBe('Enter a name');
});

test('check shows the error at once and says whether the value is valid; reset starts over', () => {
  const { result } = renderHook(() =>
    useInlineValidation({ name: 'name', value: '', validate: required }),
  );
  let ok = true;
  act(() => {
    ok = result.current.check();
  });
  expect(ok).toBe(false);
  expect(result.current.error).toBe('Enter a name');
  act(() => result.current.reset());
  expect(result.current.error).toBeUndefined();
  const valid = renderHook(() =>
    useInlineValidation({ name: 'name', value: 'Ada', validate: required }),
  );
  let validOk = false;
  act(() => {
    validOk = valid.result.current.check();
  });
  expect(validOk).toBe(true);
});

function NameForm() {
  const [value, setValue] = useState('');
  const [submits, setSubmits] = useState(0);
  const [errors, setErrors] = useState<SummaryError[]>([]);
  const name = useInlineValidation({ name: 'name', value, validate: required });
  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        setSubmits((n) => n + 1);
        const ok = name.check();
        setErrors(ok ? [] : [{ name: 'name', label: 'Name', message: required(value) ?? '' }]);
      }}
    >
      <ErrorSummary errors={errors} focusKey={submits} />
      <label>
        Name
        <Input value={value} onChange={(e) => setValue(e.target.value)} {...name.fieldProps} />
      </label>
      <FieldError name="name">{name.error}</FieldError>
      <button type="submit">Save</button>
    </form>
  );
}

test('tabbing out of an empty field shows its message and links it to the control', async () => {
  const user = userEvent.setup();
  render(<NameForm />);
  const input = screen.getByLabelText('Name');
  expect(input).not.toBeInvalid();
  await user.click(input);
  await user.tab();
  expect(input).toBeInvalid();
  expect(input).toHaveAccessibleDescription('Enter a name');
  await user.type(input, 'Ada');
  expect(input).not.toBeInvalid();
  expect(screen.queryByText('Enter a name')).toBeNull();
});

test('a failed submit shows a focused summary, and its link moves focus to the field', async () => {
  const user = userEvent.setup();
  render(<NameForm />);
  await user.click(screen.getByRole('button', { name: 'Save' }));
  const summary = screen.getByRole('region', { name: 'Fix these before saving' });
  expect(summary).toHaveFocus();
  const link = screen.getByRole('link', { name: 'Name: Enter a name' });
  expect(link).toHaveAttribute('href', '#issue-name');
  await user.click(link);
  expect(screen.getByLabelText('Name')).toHaveFocus();
});

test('a second failed submit takes focus back to the summary', async () => {
  const user = userEvent.setup();
  render(<NameForm />);
  await user.click(screen.getByRole('button', { name: 'Save' }));
  await user.click(screen.getByRole('link', { name: 'Name: Enter a name' }));
  expect(screen.getByLabelText('Name')).toHaveFocus();
  await user.click(screen.getByRole('button', { name: 'Save' }));
  expect(screen.getByRole('region', { name: 'Fix these before saving' })).toHaveFocus();
});

test('a valid submit shows no summary', async () => {
  const user = userEvent.setup();
  render(<NameForm />);
  await user.type(screen.getByLabelText('Name'), 'Ada');
  await user.click(screen.getByRole('button', { name: 'Save' }));
  expect(screen.queryByRole('region')).toBeNull();
});

test('the summary lists each error, can be titled, and renders nothing without errors', () => {
  const { container, rerender } = render(
    <ErrorSummary
      title="2 problems"
      headingLevel="h3"
      errors={[
        { name: 'a', message: 'Enter a weight' },
        { name: 'b', label: 'Reps', message: 'Enter a number' },
      ]}
    />,
  );
  expect(screen.getByRole('heading', { level: 3, name: '2 problems' })).toBeInTheDocument();
  expect(screen.getAllByRole('link').map((a) => a.textContent)).toEqual([
    'Enter a weight',
    'Reps: Enter a number',
  ]);
  fireEvent.click(screen.getByRole('link', { name: 'Enter a weight' }));
  rerender(<ErrorSummary errors={[]} />);
  expect(container).toBeEmptyDOMElement();
});
