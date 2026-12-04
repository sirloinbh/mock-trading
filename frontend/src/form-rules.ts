import {
  quantityProblem,
  startingAmount,
  startingAmountMessages,
  startingAmountProblem,
} from '../../shared/contract';
import { withoutThousands } from './format';

// #32: what the forms check before they send, from the same limits and messages the server's schemas use.

/** The starting amount in won, or the message for what is wrong. The limits and messages are the server's (shared/contract.ts). */
export function parseAmount(text: string): { amount: number } | { message: string } {
  const digits = withoutThousands(text);
  if (digits.length < 1 || digits.length > startingAmount.maxDigits || !/^\d+$/.test(digits))
    return { message: startingAmountMessages.whole };
  const amount = Number(digits);
  const problem = startingAmountProblem(amount);
  return problem ? { message: problem } : { amount };
}

/** Whole shares from 1 to 1,000,000, as the server accepts them; commas are allowed while typing. */
export function parseQuantity(text: string): { quantity: string } | { message: string } {
  const digits = text.trim().replaceAll(',', '');
  const problem = quantityProblem(digits);
  return problem ? { message: problem } : { quantity: digits };
}
