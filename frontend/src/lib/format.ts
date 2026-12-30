// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/lib/
// Text and number helpers every app used to copy (#20). All output is English. Dates are `YYYY-MM-DD` strings and are
// formatted in UTC, so no time zone moves a day. "Today" is the service day in Asia/Seoul.
import { parseDate, seoulToday } from '../components/ui/date-fields';

/**
 * `count` with its noun: plural(1, 'set') is "1 set", plural(3, 'set') is "3 sets". Pass the plural for a noun that
 * does not just add "s": plural(2, 'person', 'people') is "2 people". The count is grouped: "1,200 sets".
 */
export function plural(count: number, one: string, many = `${one}s`): string {
  return `${formatNumber(count)} ${Math.abs(count) === 1 ? one : many}`;
}

// Building an Intl formatter is slow, so each one is made once and kept (#366).
function cached<K, F>(cache: Map<K, F>, key: K, make: () => F): F {
  let format = cache.get(key);
  if (!format) {
    format = make();
    cache.set(key, format);
  }
  return format;
}

const numberFormats = new Map<number, Intl.NumberFormat>();

/** A number with thousands separators ("1,234.5"). A value that is not a finite number gives an empty string. */
export function formatNumber(value: number, maximumFractionDigits = 2): string {
  if (!Number.isFinite(value)) return '';
  return cached(
    numberFormats,
    maximumFractionDigits,
    () => new Intl.NumberFormat('en-US', { maximumFractionDigits }),
  ).format(value);
}

const currencyFormats = new Map<string, Intl.NumberFormat>();

/**
 * An amount with its currency symbol: formatCurrency(12500) is "₩12,500" (won, the default), formatCurrency(12.5, 'USD')
 * is "$12.50". The currency sets the decimals (won has none). A value that is not a finite number gives an empty string.
 */
export function formatCurrency(value: number, currency = 'KRW'): string {
  if (!Number.isFinite(value)) return '';
  return cached(
    currencyFormats,
    currency,
    () => new Intl.NumberFormat('en-US', { style: 'currency', currency }),
  ).format(value);
}

/**
 * Minutes as hours and minutes: 45 is "45m", 60 is "1h", 135 is "2h 15m". Fractions round to the nearest minute;
 * a negative or unreadable value gives "0m".
 */
export function formatDuration(totalMinutes: number): string {
  const total = Number.isFinite(totalMinutes) ? Math.max(0, Math.round(totalMinutes)) : 0;
  const hours = Math.floor(total / 60);
  const minutes = total % 60;
  if (hours === 0) return `${minutes}m`;
  return minutes === 0 ? `${hours}h` : `${hours}h ${minutes}m`;
}

export type DateStyle = 'short' | 'medium' | 'long';

const dateFormats = new Map<DateStyle, Intl.DateTimeFormat>();
const dateOptions: Record<DateStyle, Intl.DateTimeFormatOptions> = {
  short: { month: 'short', day: 'numeric' },
  medium: { year: 'numeric', month: 'short', day: 'numeric' },
  long: { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' },
};

/**
 * A `YYYY-MM-DD` day for people: short "Nov 28", medium (default) "Nov 28, 2026", long "Sat, Nov 28, 2026".
 * Text that is not a real day is returned unchanged, so a bad value is visible instead of becoming "Invalid Date".
 */
export function formatDate(day: string, style: DateStyle = 'medium'): string {
  const parts = parseDate(day);
  if (!parts) return day;
  const date = new Date(0);
  date.setUTCFullYear(parts.year, parts.month - 1, parts.day);
  return cached(
    dateFormats,
    style,
    () => new Intl.DateTimeFormat('en-US', { ...dateOptions[style], timeZone: 'UTC' }),
  ).format(date);
}

/** Today as `YYYY-MM-DD` in Asia/Seoul, the service time zone of every app. Pass `now` in tests. */
export const serviceToday = (now?: Date): string => seoulToday(now);

const relativeNumbers = new Intl.RelativeTimeFormat('en-US', { numeric: 'always', style: 'short' });
const dayNumbers = new Intl.RelativeTimeFormat('en-US', { numeric: 'auto' });

/** A moment as a `Date`; text and numbers are read as `new Date(value)`. A value that is not a moment gives null. */
function toMoment(value: Date | string | number): Date | null {
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** Whole days from the service day of `now` to the service day of `date` (Asia/Seoul): -1 is yesterday. */
function serviceDayOffset(date: Date, now: Date): number {
  const a = parseDate(serviceToday(date));
  const b = parseDate(serviceToday(now));
  if (!a || !b) return 0;
  return Math.round(
    (Date.UTC(a.year, a.month - 1, a.day) - Date.UTC(b.year, b.month - 1, b.day)) / 86_400_000,
  );
}

/**
 * A recent moment for people, in English: under a minute is "just now"; then "3 min ago", "2 hr ago" (same service day
 * in Asia/Seoul), "yesterday", and from two days back the date ("Nov 28, 2026"). A future moment mirrors this: "in 3
 * min", "in 2 hr", "tomorrow", then the date. Pass `now` in tests. A value that is not a moment gives an empty string.
 */
export function formatRelative(date: Date | string | number, now: Date = new Date()): string {
  const moment = toMoment(date);
  if (!moment) return '';
  const seconds = Math.round((moment.getTime() - now.getTime()) / 1000);
  const abs = Math.abs(seconds);
  if (abs < 60) return 'just now';
  const dayOffset = serviceDayOffset(moment, now);
  if (abs < 3600)
    return relativeNumbers.format(Math.sign(seconds) * Math.floor(abs / 60), 'minute');
  if (abs < 86_400 && dayOffset === 0)
    return relativeNumbers.format(Math.sign(seconds) * Math.floor(abs / 3600), 'hour');
  if (dayOffset === -1 || dayOffset === 1) return dayNumbers.format(dayOffset, 'day');
  return formatDate(serviceToday(moment));
}

const momentFormat = new Intl.DateTimeFormat('en-US', {
  year: 'numeric',
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
  timeZone: 'Asia/Seoul',
});

/** A moment with its date and time in Asia/Seoul, "Nov 28, 2026, 3:04 PM"; the full text behind a relative time. */
export function formatDateTime(date: Date | string | number): string {
  const moment = toMoment(date);
  return moment ? momentFormat.format(moment) : '';
}
