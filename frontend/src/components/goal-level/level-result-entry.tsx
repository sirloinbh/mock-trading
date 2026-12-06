// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/goal-level/
import { type FormEvent, useId, useState } from 'react';

import { serviceToday } from '../../lib/format';
import { cn } from '../../lib/utils';
import { Button } from '../ui/button';
import { DateField } from '../ui/date-field';
import { isDate } from '../ui/date-fields';
import { FieldError } from '../ui/field';
import { invalidProps } from '../ui/field-props';
import { NumberInput } from '../ui/number-input';
import { levelName, type LevelStatus } from './level-format';
import { LevelStatusBadge } from './level-status';

/**
 * Records one actual value of a metric at a level, with the day it was measured (#109). Over and under results are
 * both kept: the app stores the value and its date, and computes the status from the current plan (ADR-0032).
 * `previewStatus` shows the status the value would get before it is saved.
 */
export function LevelResultEntry({
  metric,
  level,
  unit,
  step = 1,
  min,
  previewStatus,
  onSubmit,
  busy = false,
  today = serviceToday(),
  className,
}: {
  /** What is measured, for example "Four-lift total". Names the number field. */
  metric: string;
  level: number;
  unit: string;
  step?: number | undefined;
  min?: number | undefined;
  previewStatus?: ((value: number) => LevelStatus | null) | undefined;
  onSubmit: (result: { value: number; date: string }) => void;
  busy?: boolean | undefined;
  /** YYYY-MM-DD; the default measured day. */
  today?: string | undefined;
  className?: string | undefined;
}) {
  const id = useId();
  const [value, setValue] = useState('');
  const [date, setDate] = useState(today);
  const [errors, setErrors] = useState<{ value?: string | undefined; date?: string | undefined }>(
    {},
  );
  const number = value.trim() === '' ? Number.NaN : Number(value);
  const valid = Number.isFinite(number);
  const preview = valid && previewStatus ? previewStatus(number) : null;
  const valueName = `${id}-value`;
  const dateName = `${id}-date`;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const next = {
      value: valid ? undefined : 'Enter a number.',
      date: isDate(date) ? undefined : 'Enter a date as YYYY-MM-DD.',
    };
    setErrors(next);
    if (next.value || next.date) return;
    onSubmit({ value: number, date });
  };

  return (
    <form
      data-slot="level-result-entry"
      aria-label={`Record a ${levelName(level)} result`}
      noValidate
      onSubmit={submit}
      className={cn('flex flex-col gap-4', className)}
    >
      <div className="flex flex-col gap-2">
        <span aria-hidden className="text-body-sm font-medium">
          {metric} ({unit})
        </span>
        <NumberInput
          label={`${metric} in ${unit}`}
          value={value}
          onValueChange={setValue}
          step={step}
          min={min}
          {...invalidProps(valueName, errors.value)}
        />
        <FieldError name={valueName}>{errors.value}</FieldError>
      </div>
      <div className="flex flex-col gap-2">
        <DateField
          label="Measured on"
          value={date}
          onValueChange={setDate}
          max={today}
          {...invalidProps(dateName, errors.date)}
        />
        <FieldError name={dateName}>{errors.date}</FieldError>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-body-sm text-muted-foreground" aria-live="polite">
          {preview ? (
            <span className="inline-flex items-center gap-2">
              This result would be <LevelStatusBadge status={preview} />
            </span>
          ) : (
            'Enter a value to see its status.'
          )}
        </p>
        <Button type="submit" disabled={busy}>
          Save result
        </Button>
      </div>
    </form>
  );
}
