// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/ui/
import { expect, test } from 'vitest';

import { caretFor, rawNumber, significantBefore, toDisplay, toRaw } from './input-mask';

test('toRaw keeps digits and drops separators, units and signs by default', () => {
  expect(toRaw('1,234,567')).toBe('1234567');
  expect(toRaw('₩ 1,200 KRW')).toBe('1200');
  expect(toRaw('12 500 kg')).toBe('12500');
  expect(toRaw('-5')).toBe('5');
  expect(toRaw('')).toBe('');
});

test('toRaw drops leading zeros but keeps a single zero', () => {
  expect(toRaw('007')).toBe('7');
  expect(toRaw('0')).toBe('0');
  expect(toRaw('000')).toBe('0');
});

test('decimals allow one dot and cut extra digits', () => {
  expect(toRaw('72.55', { decimals: 1 })).toBe('72.5');
  expect(toRaw('1.2.3', { decimals: 2 })).toBe('1.23');
  expect(toRaw('12.', { decimals: 1 })).toBe('12.');
  expect(toRaw('.5', { decimals: 1 })).toBe('0.5');
});

test('whole numbers end at the decimal point instead of joining the decimals (#355)', () => {
  expect(toRaw('12.5', { decimals: 0 })).toBe('12');
  expect(toRaw('1,200.50', { decimals: 0 })).toBe('1200');
  expect(toRaw('₩1,200.00')).toBe('1200');
  expect(toRaw('-1,200.50', { allowNegative: true })).toBe('-1200');
  expect(toRaw('.50')).toBe('');
  expect(toRaw('Rs. 1,200.50')).toBe('1200');
});

test('a sign is kept only when negative numbers are allowed', () => {
  expect(toRaw('-', { allowNegative: true })).toBe('-');
  expect(toRaw('-1,200', { allowNegative: true })).toBe('-1200');
  expect(toRaw('1-2', { allowNegative: true })).toBe('12');
});

test('toDisplay groups the integer part in thousands and keeps a trailing dot', () => {
  expect(toDisplay('')).toBe('');
  expect(toDisplay('999')).toBe('999');
  expect(toDisplay('1000')).toBe('1,000');
  expect(toDisplay('1234567.25')).toBe('1,234,567.25');
  expect(toDisplay('12.')).toBe('12.');
  expect(toDisplay('-1234')).toBe('-1,234');
});

test('rawNumber reads a value or null', () => {
  expect(rawNumber('1200')).toBe(1200);
  expect(rawNumber('')).toBeNull();
  expect(rawNumber('-')).toBeNull();
});

test('the caret follows the digits when separators appear', () => {
  // Typing a 4th digit at the end of "123": the text is "1234" with the caret at 4; the display is "1,234".
  expect(significantBefore('1234', 4)).toBe(4);
  expect(caretFor('1,234', 4)).toBe(5);
  // A caret inside: after the 2nd digit of "1,234".
  expect(caretFor('1,234', 2)).toBe(3);
  expect(caretFor('1,234', 0)).toBe(0);
  expect(caretFor('1,234', 99)).toBe(5);
});
