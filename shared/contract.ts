// The rules the server's schemas and the screens' form checks share (#32). Source of truth: shared/contract.ts.
// backend/src/contract.ts is a copy for the backend build; run `npm run contract:sync` after a change.

/** The one won cap: the largest amount an account, an order or a holding may reach (#186). */
export const MAX_WON = 1_000_000_000_000;

/** The starting amount of a mock account, in whole won. */
export const startingAmount = { min: 10_000, max: 10_000_000_000, maxDigits: 12 } as const;
export const startingAmountMessages = {
  number: 'Enter the starting amount as a number',
  whole: 'Enter the starting amount as a whole number of won',
  min: 'The starting amount must be at least ₩10,000',
  max: 'Enter a starting amount of ₩10 billion or less',
} as const;

/** The message for a starting amount in won that breaks a limit, or null when it is allowed. */
export function startingAmountProblem(amount: number): string | null {
  if (amount < startingAmount.min) return startingAmountMessages.min;
  if (amount > startingAmount.max) return startingAmountMessages.max;
  return null;
}

/** Whole shares: no leading zero, up to seven digits, and at most `quantityMax`. */
export const quantityPattern = /^[1-9]\d{0,6}$/;
export const quantityMax = 1_000_000;
export const quantityMessages = {
  whole: 'Enter the quantity as a whole number of shares',
  max: 'Enter 1,000,000 shares or fewer',
} as const;

/** The message for a quantity (digits only) the server would refuse, or null when it is allowed. */
export function quantityProblem(digits: string): string | null {
  if (!quantityPattern.test(digits)) return quantityMessages.whole;
  if (Number(digits) > quantityMax) return quantityMessages.max;
  return null;
}

/** The longest journal note or review, in characters. */
export const noteLimit = 1000;
