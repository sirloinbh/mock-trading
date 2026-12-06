// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/ui/
// Plain helpers for the range and month components (#142). Days are `YYYY-MM-DD`, months `YYYY-MM`; arithmetic is in UTC
// through date-fields.ts, so no time zone moves a day.
import { addDays, addMonths, isDate, parseDate } from './date-fields';

export type DateRange = { from: string; to: string };

export type QuickRangeId = 'today' | 'yesterday' | 'last-7-days' | 'this-month' | 'last-month';

export const quickRangeLabels: Record<QuickRangeId, string> = {
  today: 'Today',
  yesterday: 'Yesterday',
  'last-7-days': 'Last 7 days',
  'this-month': 'This month',
  'last-month': 'Last month',
};

/** The first and the last day of the month that holds `day`. */
export function monthBounds(day: string): DateRange {
  const first = `${day.slice(0, 7)}-01`;
  return { from: first, to: addDays(addMonths(first, 1), -1) };
}

/** The range a quick chip stands for, counted from `today`. "Last 7 days" ends today and includes it. */
export function quickRange(id: QuickRangeId, today: string): DateRange {
  switch (id) {
    case 'today':
      return { from: today, to: today };
    case 'yesterday': {
      const day = addDays(today, -1);
      return { from: day, to: day };
    }
    case 'last-7-days':
      return { from: addDays(today, -6), to: today };
    case 'this-month':
      return monthBounds(today);
    case 'last-month':
      return monthBounds(addMonths(`${today.slice(0, 7)}-01`, -1));
  }
}

/** Whether the whole range lies inside the optional `min` and `max` days. */
export const rangeFits = (range: DateRange, min?: string, max?: string) =>
  (min === undefined || range.from >= min) && (max === undefined || range.to <= max);

/** A range is in order when both ends are complete days and the end is not before the start; an empty end is fine. */
export function rangeProblem({ from, to }: DateRange) {
  if (isDate(from) && isDate(to) && to < from) return 'The end date is before the start date';
  return undefined;
}

/** `YYYY-MM` as parts, or null. */
export function parseMonth(text: string) {
  const match = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(text);
  return match ? { year: Number(match[1]), month: Number(match[2]) } : null;
}

export const isMonth = (text: string) => parseMonth(text) !== null;

export const formatMonth = (year: number, month: number) =>
  `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}`;

/** The month of a day (`2026-11-27` gives `2026-11`), or '' when the day is not complete. */
export const monthOf = (day: string) => (parseDate(day) ? day.slice(0, 7) : '');
