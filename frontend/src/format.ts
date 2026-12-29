// Display and date helpers for the mock trading screens: the decimal strings, percentages and times the API sends.
// Won amounts use the shared formatCurrency (lib/format.ts), so there is one won format in the app.
import { formatCurrency } from './lib/format';

/**
 * A real YYYY-MM-DD date between 1900 and 2100, the range the server accepts ("2026-02-30" is not one). The same
 * rule as `dateInput` in backend/src/money.ts; this app has no shared/contract.ts, so the rule is written out here.
 */
export function realDate(text: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
  const year = Number(text.slice(0, 4));
  if (year < 1900 || year > 2100) return false;
  const parsed = new Date(`${text}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === text;
}

/** 12500 → "₩12,500" */
export const formatWon = (amount: number) => formatCurrency(amount);

/** A decimal string from the API without trailing zeros and with thousands separators: "1234.5000" → "1,234.5". */
export function formatDecimal(text: string) {
  const [whole = '', fraction = ''] = text.split('.');
  const trimmed = fraction.replace(/0+$/, '');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return trimmed ? `${grouped}.${trimmed}` : grouped;
}

/** "1 share", "1.5 shares", "1,200 shares": a decimal quantity string from the API with its noun (#203). */
export const sharesOf = (quantity: string) =>
  `${formatDecimal(quantity)} ${/^0*1(\.0*)?$/.test(quantity) ? 'share' : 'shares'}`;

/** "1234.5000" → "$1,234.5" */
export function formatUsd(text: string) {
  return `$${formatDecimal(text)}`;
}

/** Commas only as thousands separators ("1,234.5" → "1234.5"); anything else is left in so the check fails. */
export function withoutThousands(text: string) {
  const trimmed = text.trim();
  return /^\d{1,3}(,\d{3})+(\.\d*)?$/.test(trimmed) ? trimmed.replaceAll(',', '') : trimmed;
}

const dateTime = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Asia/Seoul',
  dateStyle: 'medium',
  timeStyle: 'short',
});

/** An ISO time from the API in the service time zone, e.g. "Nov 5, 2026, 10:30 AM". */
export function formatDateTime(iso: string) {
  return dateTime.format(new Date(iso));
}

/** A percentage string from the API with its sign: "13.31" → "+13.31%", "-0.05" → "-0.05%", "0.00" → "0%". */
export function signedPercent(text: string) {
  const negative = text.startsWith('-');
  const digits = formatDecimal(negative ? text.slice(1) : text);
  if (digits === '0') return '0%';
  return `${negative ? '-' : '+'}${digits}%`;
}

/**
 * The `lang` of a text the server sent (security names, news, the pick), on an English page (#157): `ko` when it has
 * Korean letters, so a screen reader reads it with a Korean voice; otherwise nothing, and it reads as the page.
 */
export const langOf = (text: string) =>
  /[\u3131-\u318e\uac00-\ud7a3]/.test(text) ? 'ko' : undefined;
