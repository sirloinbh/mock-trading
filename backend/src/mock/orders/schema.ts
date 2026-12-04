import { z } from 'zod/v4';

import { noteLimit, quantityMax, quantityMessages, quantityPattern } from '../../contract.js';
import { dateInput as date } from '../../money.js';

// #52 Mock trading market orders (decisions 2026-11-08, issue comment):
// - One won cash balance. A US order is converted with the latest stored USD deal base rate at order time:
//   amount_krw = round(quantity × price × fx_rate), all in SQL numeric (AGENTS.project.md).
// - The fill price is the latest stored close on the server (docs/price-source.md), never a client value.
//   Orders fill at once whatever the time of day, and the screen says which day's close was used.
// - Fee = round(amount_krw × the account's fee rate), 0 by default. No taxes.
// - Whole shares only. Inactive securities (#97) cannot be bought; they can be sold.
// - A request key from the screen makes a repeated request return the first order instead of a second fill.

export const quantityField = z
  .string({ error: 'Enter the quantity' })
  .regex(quantityPattern, quantityMessages.whole)
  .refine((text) => Number(text) <= quantityMax, quantityMessages.max);
export const sideField = z.enum(['buy', 'sell'], { error: 'Choose buy or sell' });
export const securityField = z
  .string({ error: 'Choose a security' })
  .regex(/^[1-9]\d{0,14}$/, 'The security ID is not valid');

// #293 A journal note: trimmed, and empty text means "no note" (stored as NULL).
export const noteField = z
  .string({ error: 'The note must be text' })
  .max(noteLimit, `Keep the note to ${noteLimit.toLocaleString('en-US')} characters or fewer`)
  .transform((text) => text.trim() || null)
  .nullable();

export const noteBody = z
  .object(
    {
      note: noteField.optional().describe('Why the order was placed; null or empty clears it.'),
      reviewNote: noteField
        .optional()
        .describe('A later look back at the order; null or empty clears it.'),
    },
    { error: 'The request body must be a JSON object' },
  )
  .refine((body) => body.note !== undefined || body.reviewNote !== undefined, {
    error: 'Send a note or a review note',
    path: ['note'],
  });

export const journalQuery = z.object({
  before: z
    .string({ error: 'The continuation position is not valid' })
    .regex(/^[1-9]\d{0,14}$/, 'The continuation position is not valid')
    .optional(),
});

export const orderBody = z.object(
  {
    securityId: z
      .number({ error: 'Choose a security' })
      .int('The security ID is not valid')
      .positive('The security ID is not valid'),
    side: sideField,
    quantity: quantityField,
    requestKey: z.uuid({ error: 'The order key is not valid' }),
    // What the confirmation showed. The fill still uses the server's latest close and rate; these are only
    // compared with them, so an order never fills at a price the person did not see (#52 review).
    // The price and rate are compared as numbers (#196): "80000" matches "80000.0000".
    expectedPrice: z
      .string({ error: 'No confirmed quote. Review the order again' })
      .max(30, 'The confirmed quote is not valid')
      .nullable()
      .describe(
        'The close the confirmation showed, as a plain decimal string such as "70600.0000" or "70600". Compared with the stored close as a number.',
      ),
    expectedPriceDate: z
      .string({ error: 'No confirmed quote. Review the order again' })
      .max(10, 'The confirmed quote is not valid')
      .nullable()
      .describe('The trade date of that close, YYYY-MM-DD.'),
    note: noteField
      .optional()
      .describe('Why the order is placed (#293); optional, up to 1,000 characters.'),
    expectedFxRate: z
      .string({ error: 'No confirmed quote. Review the order again' })
      .max(30, 'The confirmed quote is not valid')
      .nullable()
      .describe(
        'The USD rate the confirmation showed, as a plain decimal string such as "1384.5000"; null for a won security. Compared as a number.',
      ),
  },
  { error: 'The request body must be a JSON object' },
);

export const previewQuery = z.object({
  securityId: securityField,
  side: sideField,
  quantity: quantityField,
});

// #54 Order history of an account, newest first, a page at a time. Dates are order days in the service time
// zone (KST). `before` is the id of the last order already shown.
export const historyPage = 50;
export const historyQuery = z
  .object({
    from: date.optional(),
    to: date.optional(),
    securityId: securityField.optional(),
    before: z
      .string({ error: 'The continuation position is not valid' })
      .regex(/^[1-9]\d{0,14}$/, 'The continuation position is not valid')
      .optional(),
  })
  .refine((query) => !query.from || !query.to || query.from <= query.to, {
    error: 'The start date cannot be after the end date',
    path: ['from'],
  });
