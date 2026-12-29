import express, { Router } from 'express';
import type { Pool } from 'pg';
import { z } from 'zod/v4';

import { inTransaction } from './db.js';
import { HttpError } from './standard/http.js';
import { currentUserId } from './user-scope.js';

// #29 In-app backup and restore. The backup is one JSON file of every table the person's own data lives in; a restore
// puts it into a database that has none of that data yet (a new install, or the target of a move).

/** Insert order: a table comes after the tables its foreign keys point at. */
export const BACKUP_TABLES = [
  'securities',
  'mock_accounts',
  'mock_cash_flows',
  'mock_holdings',
  'mock_orders',
  'mock_positions',
  'mock_position_questions',
  'mock_snapshots',
  'daily_picks',
  // #1327: the time zone and currency each person chose.
  'user_settings',
] as const;

/** Tables that are not the person's data: rebuilt by jobs (prices, news, calendars), secrets, or bookkeeping. */
export const EXCLUDED_TABLES = [
  'audit_log',
  'base_rates',
  'fx_rates',
  'kakao_commands',
  'kakao_connection',
  'kakao_login_states',
  'krx_holiday_sync',
  'krx_holidays',
  'krx_market_days',
  'news_items',
  'price_api_calls',
  'price_fetch_state',
  'schema_migrations',
  'security_prices',
] as const;

/** Backed-up tables whose `id` is an identity column: its counter continues after the restored ids. */
const IDENTITY_TABLES: readonly string[] = [
  'securities',
  'mock_accounts',
  'mock_cash_flows',
  'mock_orders',
  'mock_positions',
  'mock_position_questions',
  'daily_picks',
];

/**
 * Tables added after format 1 (#115): an older file may lack them, and a row can already exist here before a restore
 * (the first-run guide saves one), so they are restored with an upsert and do not count as "data already stored".
 */
const SETTINGS_TABLES: readonly string[] = ['user_settings'];

const BACKUP_FORMAT = 1;
/** The restore body can be larger than the 256 KB of the other routes. */
const RESTORE_LIMIT = '30mb';

type Db = Pick<Pool, 'query'>;

/** A table in the database that is in neither list: a new table must be put in one of them on purpose. */
export async function unlistedTables(db: Db) {
  const { rows } = await db.query<{ table_name: string }>(
    `SELECT table_name FROM information_schema.tables
     WHERE table_schema = 'public' AND table_type = 'BASE TABLE' ORDER BY table_name`,
  );
  const known = new Set<string>([...BACKUP_TABLES, ...EXCLUDED_TABLES]);
  return rows.map((row) => row.table_name).filter((name) => !known.has(name));
}

async function lastMigration(db: Db) {
  // The runner creates schema_migrations; a database set up by hand (tests) may not have it.
  const table = await db.query<{ found: boolean }>(
    "SELECT to_regclass('public.schema_migrations') IS NOT NULL AS found",
  );
  if (!table.rows[0]?.found) return '';
  const { rows } = await db.query<{ name: string | null }>(
    'SELECT max(name) AS name FROM schema_migrations',
  );
  return rows[0]?.name ?? '';
}

async function exportBackup(pool: Pool, now: () => Date) {
  const missing = await unlistedTables(pool);
  if (missing.length) {
    throw new HttpError(500, `The backup does not cover these tables yet: ${missing.join(', ')}`);
  }
  const tables: Record<string, unknown[]> = {};
  // One snapshot, so the tables agree with each other.
  const client = await pool.connect();
  try {
    await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
    for (const table of BACKUP_TABLES) {
      const { rows } = await client.query<{ row: unknown }>(
        `SELECT to_jsonb(t) AS row FROM ${table} t ORDER BY 1`,
      );
      tables[table] = rows.map((row) => row.row);
    }
    const migration = await lastMigration(client);
    await client.query('COMMIT');
    return {
      app: 'mock-trading',
      format: BACKUP_FORMAT,
      migration,
      exportedAt: now().toISOString(),
      tables,
    };
  } catch (error) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}

const backupFile = z.object(
  {
    app: z.literal('mock-trading', { error: 'This file is not a mock-trading backup' }),
    format: z.literal(BACKUP_FORMAT, { error: 'This backup file format is not supported' }),
    migration: z.string({ error: 'The backup has no migration marker' }),
    tables: z.object(
      Object.fromEntries(
        BACKUP_TABLES.map((table) => {
          const list = z.array(z.record(z.string(), z.unknown()), {
            error: `The backup has no ${table} list`,
          });
          return [table, SETTINGS_TABLES.includes(table) ? list.default([]) : list];
        }),
      ) as unknown as Record<(typeof BACKUP_TABLES)[number], z.ZodType<Record<string, unknown>[]>>,
      { error: 'The backup has no tables' },
    ),
  },
  { error: 'This file is not a mock-trading backup' },
);

/**
 * Puts a backup into a database that holds none of its data. Refuses a file from a newer migration (this install
 * cannot know its columns) and a database that already has rows in a backed-up table. Counts per table come back.
 */
async function restoreBackup(pool: Pool, input: unknown) {
  const parsed = backupFile.safeParse(input);
  if (!parsed.success)
    throw new HttpError(400, parsed.error.issues[0]?.message ?? 'Invalid backup');
  const backup = parsed.data;
  return inTransaction(pool, async (client) => {
    if (backup.migration > (await lastMigration(client))) {
      throw new HttpError(
        409,
        'This backup is from a newer version of the app. Update the app, then restore it',
      );
    }
    // Locked so two restores cannot both pass the empty check.
    await client.query('LOCK TABLE ' + BACKUP_TABLES.join(', ') + ' IN ACCESS EXCLUSIVE MODE');
    for (const table of BACKUP_TABLES) {
      if (SETTINGS_TABLES.includes(table)) continue;
      const { rows } = await client.query(`SELECT 1 FROM ${table} LIMIT 1`);
      if (rows.length) {
        throw new HttpError(
          409,
          'Restore needs an empty database: some trading data is already stored here',
        );
      }
    }
    const counts: Record<string, number> = {};
    for (const table of BACKUP_TABLES) {
      // The backup may come from another user or install: its rows belong to whoever restores it (#26). securities is shared.
      const userId = currentUserId();
      const rows =
        table === 'securities' || userId === undefined
          ? backup.tables[table]
          : backup.tables[table].map((row) => ({ ...row, user_id: userId }));
      counts[table] = rows.length;
      if (!rows.length) continue;
      await client.query(
        `INSERT INTO ${table} OVERRIDING SYSTEM VALUE
         SELECT * FROM jsonb_populate_recordset(NULL::${table}, $1::jsonb)${
           table === 'user_settings'
             ? ` ON CONFLICT (user_id) DO UPDATE SET time_zone = EXCLUDED.time_zone,
                 weight_unit = EXCLUDED.weight_unit, currency = EXCLUDED.currency, updated_at = EXCLUDED.updated_at`
             : ''
         }`,
        [JSON.stringify(rows)],
      );
      if (IDENTITY_TABLES.includes(table)) {
        await client.query(
          `SELECT setval(pg_get_serial_sequence('${table}', 'id'), (SELECT max(id) FROM ${table}))`,
        );
      }
    }
    return counts;
  }).catch((error: unknown) => {
    const pg = error as { code?: string; message?: string } | null;
    // A row the tables refuse (a broken or edited file): a 400 with the reason, not a 500.
    if (pg?.code && /^(22|23)/.test(pg.code) && !(error instanceof HttpError)) {
      throw new HttpError(
        400,
        'The backup file has rows this app cannot store: ' + (pg.message ?? ''),
      );
    }
    throw error;
  });
}

/** `GET /api/backup` downloads; `POST /api/backup/restore` restores (the body parser is the router's own). */
export function backupRouter(pool: Pool, now: () => Date) {
  const router = Router();
  router.get('/', async (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json(await exportBackup(pool, now));
  });
  router.post('/restore', express.json({ limit: RESTORE_LIMIT }), async (req, res) => {
    res.json({ restored: await restoreBackup(pool, req.body) });
  });
  return router;
}
