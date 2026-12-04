import { z } from 'zod/v4';

export const buyBody = z.object(
  {
    securityId: z
      .number({ error: 'Choose a security' })
      .int('The security ID is not valid')
      .positive('The security ID is not valid'),
    requestKey: z.uuid({ error: 'The order key is not valid' }),
    expectedAsk: z
      .string({ error: 'No confirmed quote. Review the order again' })
      .max(30, 'The confirmed quote is not valid')
      .describe('The best ask the review showed, a whole-won decimal string such as "70100".'),
  },
  { error: 'The request body must be a JSON object' },
);
export const previewQuery = z.object({
  securityId: z
    .string({ error: 'Choose a security' })
    .regex(/^[1-9]\d{0,14}$/, 'The security ID is not valid'),
});
export const strategyBody = z.object(
  {
    strategy: z.enum(['day_trade', 'long_hold'], { error: 'Choose day trade or long hold' }),
    source: z.enum(['web', 'kakao']).default('web').describe('Where the choice was made.'),
  },
  { error: 'The request body must be a JSON object' },
);
