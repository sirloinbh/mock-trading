import { expect, test } from 'vitest';

import {
  noteLimit,
  quantityProblem,
  startingAmountMessages,
  startingAmountProblem,
} from '../../shared/contract';
import { parseAmount, parseQuantity } from './form-rules';

// #32: the forms refuse exactly what the server's schemas refuse (backend/test/shared-limits.test.ts), with the same text.
test('the starting amount form uses the shared limits and messages', () => {
  expect(parseAmount('10,000')).toEqual({ amount: 10_000 });
  expect(parseAmount('10,000,000,000')).toEqual({ amount: 10_000_000_000 });
  expect(parseAmount('9,999')).toEqual({ message: startingAmountProblem(9_999) });
  expect(parseAmount('10,000,000,001')).toEqual({ message: startingAmountProblem(10_000_000_001) });
  expect(parseAmount('1,000,000,000,000')).toEqual({ message: startingAmountMessages.whole });
  expect(parseAmount('12.5')).toEqual({ message: startingAmountMessages.whole });
  expect(parseAmount('')).toEqual({ message: startingAmountMessages.whole });
});

test('the order form uses the shared quantity rules', () => {
  expect(parseQuantity('1,000,000')).toEqual({ quantity: '1000000' });
  for (const text of ['0', '1,000,001', '12345678', '1.5', '']) {
    const digits = text.replaceAll(',', '');
    expect(parseQuantity(text)).toEqual({ message: quantityProblem(digits) });
  }
});

test('the note limit is the shared one', () => {
  expect(noteLimit).toBe(1000);
});
