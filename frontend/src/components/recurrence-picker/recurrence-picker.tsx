// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/recurrence-picker/
import { useState } from 'react';

import { cn } from '../../lib/utils';
import { ToggleChips } from '../toggle-chips/toggle-chips';
import { NumberInput } from '../ui/number-input';
import { SegmentedControl } from '../ui/segmented-control';
import {
  describeRecurrence,
  MAX_INTERVAL,
  normalizeRecurrence,
  type Recurrence,
  type RecurrenceFrequency,
  unitName,
  WEEKDAYS,
} from './recurrence';

const FREQUENCIES = [
  { value: 'none', label: 'Never' },
  { value: 'daily', label: 'Daily' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
] as const;

// One picker for repeating routines, reminders and recurring records: never, daily, weekly (on chosen weekdays)
// or monthly (on a day of the month), every 1 to 99 units. A sentence under the controls says the rule in words
// and is announced when it changes. The value is controlled; use `NO_RECURRENCE` for "does not repeat".
export function RecurrencePicker({
  label = 'Repeat',
  value,
  onValueChange,
  disabled,
  className,
}: {
  label?: string | undefined;
  value: Recurrence;
  onValueChange: (value: Recurrence) => void;
  disabled?: boolean | undefined;
  className?: string | undefined;
}) {
  const [intervalDraft, setIntervalDraft] = useState<string | null>(null);
  const [dayDraft, setDayDraft] = useState<string | null>(null);
  const change = (patch: Partial<Recurrence>) =>
    onValueChange(normalizeRecurrence({ ...value, ...patch }));
  const repeats = value.frequency !== 'none';
  const unit = repeats
    ? unitName(value.frequency as Exclude<RecurrenceFrequency, 'none'>, value.interval)
    : '';

  return (
    <div data-slot="recurrence-picker" className={cn('flex flex-col gap-3', className)}>
      <SegmentedControl
        label={label}
        options={FREQUENCIES}
        value={value.frequency}
        disabled={disabled}
        onValueChange={(frequency) => change({ frequency })}
      />
      {repeats ? (
        <div className="flex items-center gap-2">
          <NumberInput
            label="Repeat every"
            value={intervalDraft ?? String(value.interval)}
            min={1}
            max={MAX_INTERVAL}
            disabled={disabled}
            inputMode="numeric"
            onValueChange={(text) => {
              setIntervalDraft(text);
              if (/^\d+$/.test(text) && Number(text) >= 1) change({ interval: Number(text) });
            }}
            onBlur={() => setIntervalDraft(null)}
          />
          <span className="text-body-sm">{unit}</span>
        </div>
      ) : null}
      {value.frequency === 'weekly' ? (
        <ToggleChips
          type="multiple"
          aria-label="Repeat on"
          disabled={disabled}
          options={WEEKDAYS.map((day) => ({ value: String(day.value), label: day.label }))}
          value={value.weekdays.map(String)}
          onValueChange={(days) => {
            // At least one weekday stays on.
            if (days.length > 0) change({ weekdays: days.map(Number) });
          }}
        />
      ) : null}
      {value.frequency === 'monthly' ? (
        <div className="flex items-center gap-2">
          <span className="text-body-sm">Day of the month</span>
          <NumberInput
            label="Day of the month"
            value={dayDraft ?? String(value.monthDay)}
            min={1}
            max={31}
            disabled={disabled}
            inputMode="numeric"
            onValueChange={(text) => {
              setDayDraft(text);
              if (/^\d+$/.test(text) && Number(text) >= 1) change({ monthDay: Number(text) });
            }}
            onBlur={() => setDayDraft(null)}
          />
        </div>
      ) : null}
      <p
        role="status"
        data-slot="recurrence-summary"
        className="text-body-sm text-muted-foreground"
      >
        {describeRecurrence(value)}
      </p>
    </div>
  );
}
