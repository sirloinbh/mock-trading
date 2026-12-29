import { formatDecimal, formatUsd } from './format';
const monthAbbreviations = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

// How a stored daily close from /api/prices reads on screen (#51). Shared by the mock trading screens.

export type Quote = {
  close: string;
  currency: 'KRW' | 'USD';
  tradeDate: string;
  fetchedAt: string | null;
  stale: boolean;
};

/** "2026-11-06" → "Nov 6" */
export function formatMonthDay(date: string) {
  return `${monthAbbreviations[Number(date.slice(5, 7)) - 1]} ${Number(date.slice(8, 10))}`;
}

/** A price in its own currency, from the decimal string as is (no floating point). */
export const formatPrice = (price: string, currency: 'KRW' | 'USD') =>
  currency === 'KRW' ? `₩${formatDecimal(price)}` : formatUsd(price);

/** The close in its own currency. */
export const formatClose = (quote: Quote) => formatPrice(quote.close, quote.currency);

/**
 * "Nov 6 close", "Nov 6 fill" for the price of the user's own order-book trade (#147), or "Delayed · Nov 6 close" for a
 * price more than 5 days old. The one place this phrase is made.
 */
export const quoteBasis = (
  quote: Pick<Quote, 'tradeDate' | 'stale'> & { source?: 'close' | 'fill' | null | undefined },
) =>
  `${quote.stale ? 'Delayed · ' : ''}${formatMonthDay(quote.tradeDate)} ${quote.source === 'fill' ? 'fill' : 'close'}`;

export const marketNames: Record<string, string> = {
  KOSPI: 'KOSPI',
  KOSDAQ: 'KOSDAQ',
  KRX_ETF: 'Korea ETF',
  NYSE: 'NYSE',
  NASDAQ: 'NASDAQ',
  NYSE_ARCA: 'NYSE Arca',
};
