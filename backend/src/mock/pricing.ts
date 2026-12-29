import type { Pool, PoolClient } from 'pg';

import { MAX_WON, wholePart } from '../money.js';
import { requireRow } from '../rows.js';
import { HttpError } from '../standard/http.js';

// #28 The price and fee math both order paths share: the close-price order of #52 (quote, problemOf, cashChange),
// the all-in book order of #307 (allInQuantity, amountsOf) and the account row they lock. All amounts are SQL numeric.

// The one won cap (#186); the CHECK ceiling of cash and amounts in 015 (10^15) stays as a backstop.
export const maxWon = BigInt(MAX_WON);

/**
 * The securities transaction tax on a sale, a share of the sale amount (0.2%): KOSPI 0.05% tax + 0.15% rural
 * development special tax, KOSDAQ 0.20%, for sales from 2026-01-01. Taken from news reports of the 2026 tax law
 * revision; no official page was reachable when this was written
 * (https://github.com/sirloinbh/money-ledger/blob/main/docs/changes/307-all-in-buy-strategy.md).
 */
const STOCK_SALE_TAX_RATE = '0.0020';

export type SecurityKind = 'stock' | 'etf';

/** #146 The transaction tax rate of a sale: ETF units are exempt, shares pay `STOCK_SALE_TAX_RATE`. */
const saleTaxRate = (kind: SecurityKind) => (kind === 'etf' ? '0' : STOCK_SALE_TAX_RATE);

export type Side = 'buy' | 'sell';
export type Db = Pool | PoolClient;
export type Account = { id: number; cash_krw: string; fee_rate: string; closed_at: Date | null };

export type QuoteRow = {
  id: number;
  symbol: string;
  name: string | null;
  currency: 'KRW' | 'USD';
  active: boolean;
  close: string | null;
  trade_date: string | null;
  fx_rate: string | null;
  rate_date: string | null;
  amount_krw: string | null;
  fee_krw: string | null;
  held: string | null;
  held_cost: string | null;
  // #113 Shares of the holding that belong to an open all-in position; only `sellPosition` may sell them.
  reserved: string | null;
  stale: boolean | null;
};

/** The latest close (and rate for USD), the won amounts for `quantity`, and what the account holds. */
export async function quote(
  db: Db,
  account: Account,
  securityId: number,
  quantity: string,
  today: string,
): Promise<QuoteRow> {
  const { rows } = await db.query<QuoteRow>(
    `SELECT s.id, s.symbol, s.name, s.currency, s.active, p.close, p.trade_date, fx.fx_rate, fx.rate_date,
            ($5::date - p.trade_date) > 5 AS stale, h.quantity AS held, h.cost_krw AS held_cost,
            (SELECT sum(op.quantity) FROM mock_positions op
             WHERE op.account_id = $3 AND op.security_id = s.id AND op.closed_at IS NULL) AS reserved,
            amount.krw AS amount_krw,
            round(amount.krw * $4::numeric) AS fee_krw
     FROM securities s
     LEFT JOIN LATERAL (
       SELECT close, trade_date FROM security_prices WHERE security_id = s.id
       ORDER BY trade_date DESC LIMIT 1
     ) p ON true
     LEFT JOIN LATERAL (
       SELECT fx_rate, rate_date FROM fx_rates WHERE currency = 'USD' AND s.currency = 'USD'
       ORDER BY rate_date DESC LIMIT 1
     ) fx ON true
     LEFT JOIN mock_holdings h ON h.account_id = $3 AND h.security_id = s.id
     CROSS JOIN LATERAL (
       SELECT CASE WHEN p.close IS NULL OR (s.currency = 'USD' AND fx.fx_rate IS NULL) THEN NULL
                   ELSE round($2::numeric * p.close * coalesce(fx.fx_rate, 1)) END AS krw
     ) amount
     WHERE s.id = $1`,
    [securityId, quantity, account.id, account.fee_rate, today],
  );
  const row = rows[0];
  if (!row) throw new HttpError(404, 'Security not found');
  return row;
}

/** The reason the order cannot fill, or null. The same checks run for the preview and the order. */
export function problemOf(account: Account, row: QuoteRow, side: Side, quantity: string) {
  if (side === 'buy' && !row.active) return 'A security with trading halted cannot be bought';
  if (row.close === null) return 'No saved close, so the order cannot be placed';
  if (row.currency === 'USD' && row.fx_rate === null) {
    return 'No saved exchange rate, so a US stock cannot be ordered';
  }
  const amount = BigInt(row.amount_krw!);
  const fee = BigInt(row.fee_krw!);
  const cash = BigInt(account.cash_krw);
  if (amount > maxWon) return 'The order amount is too large';
  if (side === 'buy' && amount + fee > cash) return 'Not enough cash';
  // The cost of a holding has the same ceiling as cash.
  if (side === 'buy' && BigInt(row.held_cost ?? '0') + amount + fee > maxWon) {
    return 'The order amount is too large';
  }
  if (side === 'sell') {
    // Whole shares on both sides, so comparing as integers is exact.
    const held = row.held === null ? 0n : BigInt(wholePart(row.held));
    if (BigInt(quantity) > held) return 'Not enough shares held';
    // #113 Shares of an open position leave only through the position, or it could never be closed.
    const reserved = row.reserved === null ? 0n : BigInt(wholePart(row.reserved));
    if (BigInt(quantity) > held - reserved) {
      return 'These shares belong to an open position. Sell the position instead';
    }
    if (cash + amount - fee > maxWon) return 'The account cash limit would be exceeded';
  }
  return null;
}

const plainDecimal = /^(\d+)(?:\.(\d+))?$/;

/** A plain decimal string without leading zeros in the whole part or trailing zeros in the fraction, or null. */
function canonicalDecimal(text: string) {
  const match = plainDecimal.exec(text);
  if (!match) return null;
  // Plain loops, not regular expressions: a long run of zeros in a user-sent value costs only a linear scan.
  let start = 0;
  const digits = match[1] ?? '';
  while (start < digits.length - 1 && digits[start] === '0') start += 1;
  const whole = digits.slice(start);
  const rest = match[2] ?? '';
  let end = rest.length;
  while (end > 0 && rest[end - 1] === '0') end -= 1;
  const fraction = rest.slice(0, end);
  return fraction ? `${whole}.${fraction}` : whole;
}

/**
 * Whether a stored numeric and a value the screen sent name the same number (#196), so `"80000"` matches
 * `"80000.0000"`. Exact on the digits, never through a JS number. Text that is not a plain decimal never matches.
 */
export function sameDecimal(stored: string | null, sent: string | null) {
  if (stored === null || sent === null) return stored === sent;
  const canonical = canonicalDecimal(sent);
  return canonical !== null && canonical === canonicalDecimal(stored);
}

/** What the account's cash changes by: minus the amount and fee for a buy, plus the amount less fee for a sale. */
export function cashChange(row: QuoteRow, side: Side) {
  const amount = BigInt(row.amount_krw!);
  const fee = BigInt(row.fee_krw!);
  return side === 'buy' ? -(amount + fee) : amount - fee;
}

/**
 * SQL for the price a holding is valued at (#147): the newer of the latest stored close and the account's latest
 * order-book fill; on the same day the close wins. Yields `close`, `trade_date` and `price_source` ('close' or 'fill'),
 * or no row. The holdings, the journal and the keep-or-sell message share it (#186), for use in a LEFT JOIN LATERAL.
 * `account` and `security` are column references of the outer query, never input.
 */
export const heldPriceSql = (account: string, security: string) => `
  SELECT close, trade_date, price_source FROM (
    (SELECT close, trade_date, 'close' AS price_source FROM security_prices WHERE security_id = ${security}
     ORDER BY trade_date DESC LIMIT 1)
    UNION ALL
    (SELECT f.price, f.price_date, 'fill' FROM mock_orders f
     WHERE f.account_id = ${account} AND f.security_id = ${security} AND f.fill_source = 'book'
     ORDER BY f.id DESC LIMIT 1)
  ) known ORDER BY trade_date DESC, price_source = 'close' DESC LIMIT 1`;

/** 404 when the mock account does not exist: the one check the list reads share. */
export async function requireAccount(db: Db, id: number) {
  const exists = await db.query('SELECT 1 FROM mock_accounts WHERE id = $1', [id]);
  if (!exists.rowCount) throw new HttpError(404, 'Mock trading account not found');
}

export async function openAccount(db: Db, id: number, lock: boolean) {
  const { rows } = await db.query<Account>(
    `SELECT id, cash_krw, fee_rate, closed_at FROM mock_accounts WHERE id = $1${lock ? ' FOR UPDATE' : ''}`,
    [id],
  );
  const found = rows[0];
  if (!found) throw new HttpError(404, 'Mock trading account not found');
  if (found.closed_at !== null) {
    throw new HttpError(409, 'This account was already reset. Refresh the page and try again');
  }
  return found;
}

/**
 * The most whole shares that `cash` pays for at `ask`, fee included, or null when not even one fits. The first
 * guess is the exact division; the fee rounds to whole won, so the share before and after it are checked too.
 */
export async function allInQuantity(db: Db, cash: string, ask: string, feeRate: string) {
  const { rows } = await db.query<{ quantity: string | null }>(
    `WITH guess AS (SELECT floor($1::numeric / ($2::numeric * (1 + $3::numeric))) AS n)
     SELECT max(q)::bigint::text AS quantity
     FROM guess, generate_series(greatest(guess.n - 1, 1), guess.n + 1) AS q
     WHERE q * $2::numeric + round(q * $2::numeric * $3::numeric) <= $1::numeric`,
    [cash, ask, feeRate],
  );
  return requireRow(rows).quantity;
}

export type Amounts = { amount: string; fee: string; tax: string };

/**
 * The won amounts of `quantity` shares at a whole-won `price`, all in SQL numeric. `tax` is what a sale of this kind
 * of security pays; a buy pays none and ignores it.
 */
export async function amountsOf(
  db: Db,
  quantity: string,
  price: string,
  feeRate: string,
  kind: SecurityKind,
) {
  const { rows } = await db.query<Amounts>(
    `SELECT a::text AS amount, round(a * $3::numeric)::text AS fee, round(a * $4::numeric)::text AS tax
     FROM (SELECT round($1::numeric * $2::numeric) AS a) t`,
    [quantity, price, feeRate, saleTaxRate(kind)],
  );
  return requireRow(rows);
}
