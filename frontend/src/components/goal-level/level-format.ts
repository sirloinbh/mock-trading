// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/goal-level/
import { formatDate } from '../../lib/format';
import { addDays, parseDate } from '../ui/date-fields';

// Text helpers of the Level menu (#109, project-standards ADR-0032). The app computes targets, rates and statuses
// with `@sirloinbh/goal-levels` and passes the results in; the components only show them.

/** The status of a level or a sub-goal, from its achievement rate: >= 110 %, >= 100 %, >= 80 %, below. */
export type LevelStatus = 'over' | 'met' | 'partial' | 'missed';

export const STATUS_TEXT: Record<LevelStatus, string> = {
  over: 'Over target',
  met: 'Met',
  partial: 'Partial',
  missed: 'Missed',
};

/** The words a status badge shows; also usable in sentences and screen reader text. */
export const statusText = (status: LevelStatus | null | undefined): string =>
  status ? STATUS_TEXT[status] : 'Not recorded';

/** "Lv3": the short name of a level. */
export const levelName = (level: number): string => `Lv${level}`;

/** A level's dates for people: the end date is exclusive in the data, so the last day shown is the day before it. */
export const levelPeriod = (start: string, end: string): string =>
  `${formatDate(start)} to ${formatDate(addDays(end, -1))}`;

const dayNumber = (day: string) => {
  const parts = parseDate(day);
  return parts ? Date.UTC(parts.year, parts.month - 1, parts.day) / 86_400_000 : null;
};

/** "120 days left", "Last day", or "Ended" for a level that runs from its start up to the exclusive end. */
export function daysLeftText(end: string, today: string): string {
  const a = dayNumber(today);
  const b = dayNumber(end);
  const days = a !== null && b !== null ? b - a : null;
  if (days === null || days <= 0) return 'Ended';
  return days === 1 ? 'Last day' : `${days} days left`;
}
