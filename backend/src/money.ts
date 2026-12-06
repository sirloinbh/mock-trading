import { z } from 'zod/v4';

// Won amounts on the server, in one place, and the two input rules the mock trading routes share. The same values
// and rules as money-ledger shared/contract.ts. This app has no shared/contract.ts (features.contract is off), so
// they live here; if the screens (#11) want to check them before sending, move them to a shared contract then.

/**
 * A won amount from PostgreSQL (`bigint` and `numeric` sums come back as strings) as a JSON number. A value outside
 * the safe integer range throws instead of turning into a rounded number; the route answers 500.
 */
export function won(text: string): number;
export function won(text: string | null): number | null;
export function won(text: string | null) {
  if (text === null) return null;
  const amount = Number(text);
  if (!Number.isSafeInteger(amount)) throw new Error(`won amount out of safe range: ${text}`);
  return amount;
}

// The one won cap, ₩1 trillion, is in the shared contract. Every won amount a person enters and every computed position
// is at most this much; low enough that thousands of them still add up to an exact JS number (Number.MAX_SAFE_INTEGER
// is about 9 × 10^15). The database CHECK constraints stay at 10^15 as a backstop.
export { MAX_WON } from './contract.js';

/** A YYYY-MM-DD date in the service calendar: a real date between 1900 and 2100 ("2026-02-30" is not one). */
export const dateInput = z
  .string({ error: 'Enter the date as YYYY-MM-DD' })
  .regex(/^\d{4}-\d{2}-\d{2}$/, { error: 'Enter the date as YYYY-MM-DD', abort: true })
  // PostgreSQL has no year 0, and far-off years are typos: keep dates in a range a ledger can mean.
  .refine(
    (value) => {
      const year = Number(value.slice(0, 4));
      return year >= 1900 && year <= 2100;
    },
    { error: 'Enter a date between 1900 and 2100', abort: true },
  )
  .refine((value) => {
    const parsed = new Date(`${value}T00:00:00Z`);
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
  }, 'That date does not exist');

/** The part of a decimal string before the point: "12.50" → "12". Without a point it is the whole text. */
export function wholePart(text: string): string {
  return text.split('.')[0] ?? text;
}
