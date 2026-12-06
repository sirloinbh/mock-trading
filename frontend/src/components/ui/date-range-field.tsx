// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/ui/
import { useId } from 'react';

import { cn } from '../../lib/utils';
import { DateField } from './date-field';
import { isDate, seoulToday } from './date-fields';
import { type DateRange, type QuickRangeId,rangeProblem } from './date-range';
import { QuickDateChips } from './quick-date-chips';

// A period: a start and an end date (#142). Each end is a DateField, so people can type or pick from the calendar. The
// calendar of the start day stops at the end day and the other way round, and an end before the start is named in words
// and marks the end field with `aria-invalid`. Quick chips (Today, Last 7 days, ...) fill both ends at once. The value
// is two strings like DateField's: a full `YYYY-MM-DD`, or whatever is typed so far.

function DateRangeField({
  label,
  value,
  onValueChange,
  min,
  max,
  today = seoulToday(),
  weekStartsOn = 0,
  presets,
  className,
}: {
  /** Names the pair, for example "Period". */
  label: string;
  value: DateRange;
  onValueChange: (range: DateRange) => void;
  min?: string | undefined;
  max?: string | undefined;
  today?: string | undefined;
  weekStartsOn?: 0 | 1 | undefined;
  /** Quick chips above the fields. Pass `true` for the default set, or a list. Default: none. */
  presets?: boolean | QuickRangeId[] | undefined;
  className?: string | undefined;
}) {
  const problemId = useId();
  const problem = rangeProblem(value);
  return (
    <fieldset data-slot="date-range-field" className={cn('flex min-w-0 flex-col gap-2', className)}>
      <legend className="mb-2 text-body-sm font-medium">{label}</legend>
      {presets ? (
        <QuickDateChips
          label={`${label} quick dates`}
          value={value}
          today={today}
          min={min}
          max={max}
          presets={Array.isArray(presets) ? presets : undefined}
          onPick={onValueChange}
        />
      ) : null}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <DateField
          label="Start date"
          value={value.from}
          onValueChange={(from) => onValueChange({ ...value, from })}
          min={min}
          max={isDate(value.to) && (max === undefined || value.to < max) ? value.to : max}
          today={today}
          weekStartsOn={weekStartsOn}
        />
        <DateField
          label="End date"
          value={value.to}
          onValueChange={(to) => onValueChange({ ...value, to })}
          min={isDate(value.from) && (min === undefined || value.from > min) ? value.from : min}
          max={max}
          today={today}
          weekStartsOn={weekStartsOn}
          aria-invalid={problem ? true : undefined}
          aria-describedby={problem ? problemId : undefined}
        />
      </div>
      {problem ? (
        <p id={problemId} role="alert" className="text-caption font-semibold text-destructive">
          {problem}
        </p>
      ) : null}
    </fieldset>
  );
}

export { DateRangeField };
