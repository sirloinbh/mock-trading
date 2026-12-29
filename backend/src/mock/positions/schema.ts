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
const won = z.number().int();
/** One position as every positions route sends it (`toPosition`). Prices and quantities are decimal strings. */
const positionSchema = z.object({
  id: z.number().int(),
  accountId: z.number().int(),
  security: z.object({ id: z.number().int(), symbol: z.string(), name: z.string().nullable() }),
  quantity: z.string(),
  strategy: z.enum(['undecided', 'day_trade', 'long_hold']),
  strategyChosenAt: z.string().nullable(),
  strategySource: z.string().nullable(),
  openedAt: z.string(),
  closedAt: z.string().nullable(),
  carriedOverAt: z.string().nullable(),
  exitReason: z.enum(['take_profit', 'stop_loss', 'manual']).nullable(),
  netGainKrw: won.nullable(),
  netGainPct: z.string().nullable(),
  buy: z.object({ price: z.string(), amountKrw: won, feeKrw: won }),
  sell: z.object({ price: z.string(), amountKrw: won, feeKrw: won, taxKrw: won }).nullable(),
});
export const positionResponse = z.object({ position: positionSchema });
export const strategyBody = z.object(
  {
    strategy: z.enum(['day_trade', 'long_hold'], { error: 'Choose day trade or long hold' }),
    source: z.enum(['web', 'kakao']).default('web').describe('Where the choice was made.'),
  },
  { error: 'The request body must be a JSON object' },
);
