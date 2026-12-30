// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/goal-level/
import { type FormEvent, useId, useState } from 'react';

import { serviceToday } from '../../lib/format';
import { cn } from '../../lib/utils';
import { BusyButton } from '../busy-button/busy-button';
import { DateField } from '../ui/date-field';
import { isDate } from '../ui/date-fields';
import { FieldError } from '../ui/field';
import { invalidProps } from '../ui/field-props';
import { Label } from '../ui/label';
import { NativeSelect } from '../ui/native-select';
import { NumberInput } from '../ui/number-input';
import { optionalNumber } from '../ui/number-step';
import { levelName, type LevelStatus } from './level-format';
import { LevelStatusBadge } from './level-status';

/** A level the result may belong to. `start` is its first day; `end` is the next level's first day. */
export type EntryLevel = { level: number; start: string; end: string };

/**
 * Records one actual value of a metric at a level, with the day it was measured (#109). Over and under results are
 * both kept: the app stores the value and its date, and computes the status from the current plan (ADR-0032).
 * `previewStatus` shows the status the value would get before it is saved.
 *
 * With `levels` the person can choose the level. It follows the measured day until it is chosen by hand, so a value
 * measured on December 31 and entered on January 1 lands on the level it belongs to (#424).
 */
export function LevelResultEntry({
  metric,
  level: currentLevel,
  levels,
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
  /** The level of the result; with `levels`, the one used when no level covers the measured day. */
  level: number;
  /** The levels to choose from, lowest first. Leave it out to fix the level. */
  levels?: readonly EntryLevel[] | undefined;
  unit: string;
  step?: number | undefined;
  min?: number | undefined;
  previewStatus?: ((value: number, level: number) => LevelStatus | null) | undefined;
  /** When it returns a promise, the form empties itself once that resolves; after a rejection the input stays. */
  onSubmit: (result: { value: number; date: string; level: number }) => void | Promise<unknown>;
  busy?: boolean | undefined;
  /** YYYY-MM-DD; the default measured day. */
  today?: string | undefined;
  className?: string | undefined;
}) {
  const id = useId();
  const [value, setValue] = useState('');
  const [date, setDate] = useState(today);
  const [chosen, setChosen] = useState<number | null>(null);
  const [errors, setErrors] = useState<{ value?: string | undefined; date?: string | undefined }>(
    {},
  );
  const number = optionalNumber(value) ?? Number.NaN;
  const valid = Number.isFinite(number) && (min === undefined || number >= min);
  const first = levels?.[0];
  const level =
    chosen ??
    levels?.find((l) => l.start <= date && date < l.end)?.level ??
    (first && isDate(date) && date < first.start ? first.level : currentLevel);
  const preview = valid && previewStatus ? previewStatus(number, level) : null;
  const valueName = `${id}-value`;
  const dateName = `${id}-date`;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    const next = {
      value: valid
        ? undefined
        : Number.isFinite(number)
          ? `Enter ${min} or more.`
          : 'Enter a number.',
      // Both are YYYY-MM-DD, so text order is date order.
      date: !isDate(date)
        ? 'Enter a date as YYYY-MM-DD.'
        : date > today
          ? 'Enter today or an earlier date.'
          : undefined,
    };
    setErrors(next);
    if (next.value || next.date) return;
    onSubmit({ value: number, date, level })?.then(
      () => {
        setValue('');
        setChosen(null);
      },
      () => {}, // The app shows the reason; what was typed stays.
    );
  };

  return (
    <form
      data-slot="level-result-entry"
      aria-label={levels ? `Record a result of ${metric}` : `Record a ${levelName(level)} result`}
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
        <Label htmlFor={`${id}-measured`}>Measured on</Label>
        <DateField
          id={`${id}-measured`}
          label="Measured on"
          value={date}
          onValueChange={setDate}
          max={today}
          {...invalidProps(dateName, errors.date)}
        />
        <FieldError name={dateName}>{errors.date}</FieldError>
      </div>
      {levels ? (
        <div className="flex flex-col gap-2">
          <Label htmlFor={`${id}-level`}>For level</Label>
          <NativeSelect
            id={`${id}-level`}
            value={level}
            onChange={(event) => setChosen(Number(event.target.value))}
          >
            {levels.map((l) => (
              <option key={l.level} value={l.level}>
                {levelName(l.level)}
              </option>
            ))}
          </NativeSelect>
        </div>
      ) : null}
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
        <BusyButton type="submit" busy={busy} busyLabel="Saving">
          Save result
        </BusyButton>
      </div>
    </form>
  );
}
