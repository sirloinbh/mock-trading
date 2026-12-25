import { z } from 'zod/v4';

import type { Db } from './routes/shared.js';
import { defineTool } from './standard/tools.js';

// The AI tools of the app (ADR-0017, docs/ai-tools.md in project-standards). Read-only: shared-ai lists them as
// `mock_trading__<name>`, and news-digest reads the holdings through it to highlight news about what I hold (#49).

type Holding = { symbol: string; name: string; market: string; currency: string };

/**
 * The securities held in the open mock account right now, one row each, by symbol. Names and symbols only: no quantity,
 * cost or value leaves the app through this tool.
 */
async function listHeldSecurities(db: Db, limit: number): Promise<Holding[]> {
  const { rows } = await db.query<{
    symbol: string;
    name: string | null;
    market: string;
    currency: string;
  }>(
    `SELECT s.symbol, s.name, s.market, s.currency
       FROM securities s
      WHERE EXISTS (SELECT 1 FROM mock_holdings h JOIN mock_accounts a ON a.id = h.account_id
                     WHERE h.security_id = s.id AND h.quantity > 0 AND a.closed_at IS NULL
                       AND a.user_id = coalesce(nullif(current_setting('app.user_id', true), ''), 'local'))
      ORDER BY s.symbol, s.market
      LIMIT $1`,
    [limit],
  );
  return rows.map((row) => ({
    symbol: row.symbol,
    name: row.name ?? row.symbol,
    market: row.market,
    currency: row.currency,
  }));
}

export const tools = [
  defineTool({
    name: 'list_holdings',
    description:
      'List the securities currently held in the open mock trading account: symbol, name, market and currency (no quantities or amounts).',
    input: z.object({ limit: z.number().int().min(1).max(500).default(200) }),
    access: 'read',
    action: 'read',
    entity: 'holding',
    run: async ({ limit }, { db }: { db: Db }) => ({
      result: await listHeldSecurities(db, limit),
    }),
  }),
];
