// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/ui/
import { expect, test } from 'vitest';

import { formatMonth, isMonth, monthBounds, monthOf, parseMonth, quickRange, rangeFits, rangeProblem } from './date-range';

test('quick ranges are counted from today and include it', () => {
  const today = '2026-12-04';
  expect(quickRange('today', today)).toEqual({ from: '2026-12-04', to: '2026-12-04' });
  expect(quickRange('yesterday', today)).toEqual({ from: '2026-12-03', to: '2026-12-03' });
  expect(quickRange('last-7-days', today)).toEqual({ from: '2026-11-28', to: '2026-12-04' });
  expect(quickRange('this-month', today)).toEqual({ from: '2026-12-01', to: '2026-12-31' });
  expect(quickRange('last-month', today)).toEqual({ from: '2026-11-01', to: '2026-11-30' });
});

test('ranges cross month and year ends and leap days', () => {
  expect(quickRange('yesterday', '2026-01-01')).toEqual({ from: '2025-12-31', to: '2025-12-31' });
  expect(quickRange('last-month', '2026-01-15')).toEqual({ from: '2025-12-01', to: '2025-12-31' });
  expect(monthBounds('2024-02-10')).toEqual({ from: '2024-02-01', to: '2024-02-29' });
  expect(monthBounds('2026-02-10').to).toBe('2026-02-28');
});

test('rangeFits and rangeProblem', () => {
  const range = { from: '2026-11-01', to: '2026-11-30' };
  expect(rangeFits(range)).toBe(true);
  expect(rangeFits(range, '2026-11-02')).toBe(false);
  expect(rangeFits(range, undefined, '2026-11-29')).toBe(false);
  expect(rangeProblem({ from: '2026-11-05', to: '2026-11-04' })).toMatch(/before the start/);
  expect(rangeProblem({ from: '2026-11-05', to: '2026-11-05' })).toBeUndefined();
  expect(rangeProblem({ from: '2026-11-05', to: '2026-11-0' })).toBeUndefined();
  expect(rangeProblem({ from: '', to: '' })).toBeUndefined();
});

test('month helpers read and write YYYY-MM', () => {
  expect(parseMonth('2026-11')).toEqual({ year: 2026, month: 11 });
  expect(parseMonth('2026-13')).toBeNull();
  expect(parseMonth('2026-1')).toBeNull();
  expect(isMonth('0999-01')).toBe(true);
  expect(formatMonth(999, 1)).toBe('0999-01');
  expect(monthOf('2026-11-27')).toBe('2026-11');
  expect(monthOf('2026-11')).toBe('');
});
