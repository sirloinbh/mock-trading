// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/lib/
import { expect, test } from 'vitest';

import { optionalNumber } from '../components/ui/number-step';
import {
  formatCurrency,
  formatDate,
  formatDateTime,
  formatDuration,
  formatNumber,
  formatRelative,
  plural,
  serviceToday,
} from './format';

test('plural picks the singular only for exactly one and groups the count', () => {
  expect(plural(1, 'set')).toBe('1 set');
  expect(plural(0, 'set')).toBe('0 sets');
  expect(plural(3, 'set')).toBe('3 sets');
  expect(plural(1200, 'set')).toBe('1,200 sets');
  expect(plural(-1, 'point')).toBe('-1 point');
  expect(plural(2, 'person', 'people')).toBe('2 people');
  expect(plural(1, 'person', 'people')).toBe('1 person');
});

test('formatNumber groups digits, trims to two decimals and hides what is not a number', () => {
  expect(formatNumber(1234567)).toBe('1,234,567');
  expect(formatNumber(1234.5)).toBe('1,234.5');
  expect(formatNumber(1.23456)).toBe('1.23');
  expect(formatNumber(1.23456, 4)).toBe('1.2346');
  expect(formatNumber(-0.5)).toBe('-0.5');
  expect(formatNumber(Number.NaN)).toBe('');
  expect(formatNumber(Number.POSITIVE_INFINITY)).toBe('');
});

test('formatDuration writes hours and minutes', () => {
  expect(formatDuration(0)).toBe('0m');
  expect(formatDuration(45)).toBe('45m');
  expect(formatDuration(60)).toBe('1h');
  expect(formatDuration(135)).toBe('2h 15m');
  expect(formatDuration(1500)).toBe('25h');
  expect(formatDuration(59.6)).toBe('1h');
  expect(formatDuration(-5)).toBe('0m');
  expect(formatDuration(Number.NaN)).toBe('0m');
});

test('formatDate writes a day in three styles and returns bad text unchanged', () => {
  expect(formatDate('2026-11-28')).toBe('Nov 28, 2026');
  expect(formatDate('2026-11-28', 'short')).toBe('Nov 28');
  expect(formatDate('2026-11-28', 'long')).toBe('Sat, Nov 28, 2026');
  expect(formatDate('2024-02-29')).toBe('Feb 29, 2024');
  expect(formatDate('2026-02-30')).toBe('2026-02-30');
  expect(formatDate('yesterday')).toBe('yesterday');
});

test('serviceToday is the day in Asia/Seoul, not in UTC', () => {
  expect(serviceToday(new Date('2026-11-27T14:59:59Z'))).toBe('2026-11-27');
  expect(serviceToday(new Date('2026-11-27T15:00:00Z'))).toBe('2026-11-28');
  expect(serviceToday()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
});

test('optionalNumber (the shared amount reader) accepts up to 15 significant digits', () => {
  expect(optionalNumber('123456789012345')).toBe(123456789012345);
  expect(optionalNumber('1234567890.12345')).toBe(1234567890.12345);
  expect(optionalNumber('0.000000000000001')).toBe(1e-15);
  expect(optionalNumber('-123456789012345')).toBe(-123456789012345);
  expect(optionalNumber('1234567890123456')).toBeNaN();
  expect(optionalNumber('12345678901234.567')).toBeNaN();
  expect(optionalNumber('')).toBeNull();
});

test('formatCurrency shows won by default, follows the currency decimals and hides what is not a number', () => {
  expect(formatCurrency(12500)).toBe('₩12,500');
  expect(formatCurrency(0)).toBe('₩0');
  expect(formatCurrency(-3000)).toBe('-₩3,000');
  expect(formatCurrency(1234567.4)).toBe('₩1,234,567');
  expect(formatCurrency(12.5, 'USD')).toBe('$12.50');
  expect(formatCurrency(1200, 'JPY')).toBe('¥1,200');
  expect(formatCurrency(Number.NaN)).toBe('');
  expect(formatCurrency(Number.POSITIVE_INFINITY, 'USD')).toBe('');
});

// 2026-12-23 12:00 in Seoul is 03:00 UTC.
const NOW = new Date('2026-12-23T03:00:00Z');
const ago = (seconds: number) => new Date(NOW.getTime() - seconds * 1000);

test('formatRelative: under a minute is "just now", then minutes and hours', () => {
  expect(formatRelative(ago(0), NOW)).toBe('just now');
  expect(formatRelative(ago(59), NOW)).toBe('just now');
  expect(formatRelative(ago(60), NOW)).toBe('1 min. ago');
  expect(formatRelative(ago(179), NOW)).toBe('2 min. ago');
  expect(formatRelative(ago(59 * 60 + 59), NOW)).toBe('59 min. ago');
  expect(formatRelative(ago(3600), NOW)).toBe('1 hr. ago');
  expect(formatRelative(ago(11 * 3600), NOW)).toBe('11 hr. ago');
});

test('formatRelative: a time on the previous service day is "yesterday", older ones are dates', () => {
  // 13 hours before 12:00 Seoul is 23:00 the day before.
  expect(formatRelative(ago(13 * 3600), NOW)).toBe('yesterday');
  expect(formatRelative(ago(30 * 3600), NOW)).toBe('yesterday');
  expect(formatRelative(ago(2 * 86_400), NOW)).toBe('Dec 21, 2026');
  expect(formatRelative('2025-01-05T00:00:00Z', NOW)).toBe('Jan 5, 2025');
});

test('formatRelative: future times mirror the past ones', () => {
  expect(formatRelative(ago(-30), NOW)).toBe('just now');
  expect(formatRelative(ago(-300), NOW)).toBe('in 5 min.');
  expect(formatRelative(ago(-2 * 3600), NOW)).toBe('in 2 hr.');
  expect(formatRelative(ago(-13 * 3600), NOW)).toBe('tomorrow');
  expect(formatRelative(ago(-3 * 86_400), NOW)).toBe('Dec 26, 2026');
});

test('formatRelative accepts text and numbers, and gives an empty string for a bad value', () => {
  expect(formatRelative('2026-12-23T02:57:00Z', NOW)).toBe('3 min. ago');
  expect(formatRelative(NOW.getTime() - 180_000, NOW)).toBe('3 min. ago');
  expect(formatRelative('not a time', NOW)).toBe('');
});

test('formatDateTime writes the Seoul date and time, and gives an empty string for a bad value', () => {
  expect(formatDateTime(NOW)).toBe('Dec 23, 2026, 12:00 PM');
  expect(formatDateTime('nope')).toBe('');
});
