// Managed file. Edit it in sirloinbh/project-standards templates/query/frontend/src/level/
// The field messages of one Level form (project-standards #1795): the message sits under its input, is linked to it, and a
// failed submit moves focus to the first wrong input, so it is read again each time.
import { useState } from 'react';

import { isDate } from '../components/ui/date-fields';
import { invalidProps } from '../components/ui/field-props';

export function useFieldErrors() {
  const [errors, setErrors] = useState<Record<string, string>>({});
  return {
    /** The message of the input with this id, for FieldError. */
    of: (id: string) => errors[id],
    /** `aria-invalid` and `aria-describedby` for the input with this id. */
    props: (id: string) => invalidProps(id, errors[id]),
    /** Takes `[input id, message or undefined]` in screen order; true when no input has a message. */
    check: (found: readonly (readonly [string, string | undefined])[]) => {
      const wrong = found.filter((entry): entry is [string, string] => entry[1] !== undefined);
      setErrors(Object.fromEntries(wrong));
      document.getElementById(wrong[0]?.[0] ?? '')?.focus();
      return wrong.length === 0;
    },
  };
}

export const numberError = (value: string) => (value.trim() !== '' && Number.isFinite(Number(value)) ? undefined : 'Enter a number.');
export const textError = (value: string, message: string) => (value.trim() ? undefined : message);
export const dateError = (value: string) => (isDate(value) ? undefined : 'Enter a date as YYYY-MM-DD.');
/** The message of a deadline that is not a day, or is before a valid start. */
export const deadlineError = (deadline: string, start: string) => dateError(deadline) ?? (isDate(start) && deadline < start ? 'The deadline must not be before the start date.' : undefined);
