// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/form-errors/
import { useState } from 'react';

import { invalidProps } from '../ui/field-props';

/**
 * Inline validation (UI Pattern Atlas): a field says what is wrong once the person leaves it, not while they are still typing the first time.
 * The error appears after the first blur (or after `check()` on submit), and from then on follows the value, so it clears the moment the
 * value is fixed.
 *
 * `validate` returns the message, or `undefined` when the value is fine. Show the message with `<FieldError name={name}>{error}</FieldError>`.
 */
export function useInlineValidation<T>({
  name,
  value,
  validate,
}: {
  /** The field name; ties the control to its `FieldError` through `aria-describedby` (the same `name` as the `FieldError`). */
  name: string;
  value: T;
  validate: (value: T) => string | undefined;
}): {
  /** The message to show, or `undefined` before the first blur and when the value is valid. */
  error: string | undefined;
  /** Spread onto the control: `onBlur` starts validating, and an invalid control gets `aria-invalid` and `aria-describedby`. */
  fieldProps: { onBlur: () => void; 'aria-invalid'?: true; 'aria-describedby'?: string };
  /** For submit: shows the error now and returns whether the value is valid. */
  check: () => boolean;
  /** Forgets that the field was visited, for a form that was saved or cleared. */
  reset: () => void;
} {
  const [touched, setTouched] = useState(false);
  const message = validate(value);
  const error = touched ? message : undefined;
  return {
    error,
    fieldProps: { onBlur: () => setTouched(true), ...invalidProps(name, error) },
    check: () => {
      setTouched(true);
      return message === undefined;
    },
    reset: () => setTouched(false),
  };
}
