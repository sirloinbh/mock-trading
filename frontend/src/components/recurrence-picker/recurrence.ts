// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/recurrence-picker/
export type RecurrenceFrequency = 'none' | 'daily' | 'weekly' | 'monthly';

// A repeat rule. `weekdays` (0 = Sunday to 6 = Saturday) is used by weekly rules, `monthDay` (1 to 31) by monthly ones.
export type Recurrence = {
  frequency: RecurrenceFrequency;
  interval: number;
  weekdays: number[];
  monthDay: number;
};

export const NO_RECURRENCE: Recurrence = {
  frequency: 'none',
  interval: 1,
  weekdays: [1],
  monthDay: 1,
};

export const MAX_INTERVAL = 99;

// Monday first, to match the month calendar.
export const WEEKDAYS = [
  { value: 1, label: 'Mon' },
  { value: 2, label: 'Tue' },
  { value: 3, label: 'Wed' },
  { value: 4, label: 'Thu' },
  { value: 5, label: 'Fri' },
  { value: 6, label: 'Sat' },
  { value: 0, label: 'Sun' },
] as const;

const unitOf: Record<Exclude<RecurrenceFrequency, 'none'>, string> = {
  daily: 'day',
  weekly: 'week',
  monthly: 'month',
};

export function unitName(
  frequency: Exclude<RecurrenceFrequency, 'none'>,
  interval: number,
): string {
  return interval === 1 ? unitOf[frequency] : `${unitOf[frequency]}s`;
}

// A plain sentence for the rule, for example "Every 2 weeks on Mon, Wed".
export function describeRecurrence(rule: Recurrence): string {
  if (rule.frequency === 'none') return 'Does not repeat';
  const every =
    rule.interval === 1
      ? `Every ${unitOf[rule.frequency]}`
      : `Every ${rule.interval} ${unitName(rule.frequency, rule.interval)}`;
  if (rule.frequency === 'weekly') {
    const days = WEEKDAYS.filter((day) => rule.weekdays.includes(day.value)).map(
      (day) => day.label,
    );
    return days.length > 0 ? `${every} on ${days.join(', ')}` : every;
  }
  if (rule.frequency === 'monthly') {
    const base = `${every} on day ${rule.monthDay}`;
    return rule.monthDay > 28 ? `${base} (the last day in shorter months)` : base;
  }
  return every;
}

// Keep a rule valid: a whole interval from 1 to 99, a month day from 1 to 31, and at least one weekday.
export function normalizeRecurrence(rule: Recurrence): Recurrence {
  const whole = (n: number, min: number, max: number) =>
    Math.min(max, Math.max(min, Number.isFinite(n) ? Math.trunc(n) : min));
  const weekdays = [
    ...new Set(rule.weekdays.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6)),
  ];
  return {
    frequency: rule.frequency,
    interval: whole(rule.interval, 1, MAX_INTERVAL),
    weekdays: weekdays.length > 0 ? weekdays : [1],
    monthDay: whole(rule.monthDay, 1, 31),
  };
}
