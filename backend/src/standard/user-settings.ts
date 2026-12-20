// Managed file. Edit it in sirloinbh/project-standards templates/user-settings/backend/src/standard/
// Shared per-user settings (#1327): time zone, units (kg or lb) and currency per user instead of the owner's fixed
// Seoul, kg and won. One `user_settings` table, a validated read and save, and an pair of Express handlers. This file imports only
// types and `Intl`, so the central repository tests it with a fake. Docs: docs/user-settings.md in project-standards.
//
//   await db.query(USER_SETTINGS_SQL);                              // the app's next migration
//   const settings = settingsHandlers(pool);                       // after the shared sign-in sets req.user
//   router.get('/api/settings', settings.get);  router.put('/api/settings', settings.put);
//   const { timeZone } = await readSettings(pool, userId);          // defaults when the user has saved nothing
import type { Request, Response } from 'express';

/** What `new Pool()` of `pg` offers, so a test can pass a fake. */
export type SettingsDb = {
  query: (text: string, values?: unknown[]) => Promise<{ rows: Record<string, unknown>[] }>;
};

export type WeightUnit = 'kg' | 'lb';
export type UserSettings = { timeZone: string; weightUnit: WeightUnit; currency: string };

/** What a user sees before choosing: the owner's values, so existing behaviour does not change. */
export const DEFAULT_SETTINGS: UserSettings = {
  timeZone: 'Asia/Seoul',
  weightUnit: 'kg',
  currency: 'KRW',
};

/** The `user_settings` table: one row per user. Safe to run twice. Add the RLS policy of docs/user-data.md when the app adopts it. */
export const USER_SETTINGS_SQL = `CREATE TABLE IF NOT EXISTS user_settings (
  user_id text PRIMARY KEY,
  time_zone text NOT NULL,
  weight_unit text NOT NULL CHECK (weight_unit IN ('kg', 'lb')),
  currency text NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  updated_at timestamptz NOT NULL DEFAULT now()
);`;

export const INVALID_MESSAGE =
  'Settings need a time zone such as Asia/Seoul, a weight unit of kg or lb, and a 3-letter currency code such as KRW';

function validTimeZone(value: unknown): value is string {
  if (typeof value !== 'string' || value.length > 64) return false;
  try {
    new Intl.DateTimeFormat('en', { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

/** The settings in `input` (a request body), or undefined when any field is missing or invalid. All three are required. */
export function parseSettings(input: unknown): UserSettings | undefined {
  if (typeof input !== 'object' || input === null) return undefined;
  const { timeZone, weightUnit, currency } = input as Record<string, unknown>;
  if (!validTimeZone(timeZone)) return undefined;
  if (weightUnit !== 'kg' && weightUnit !== 'lb') return undefined;
  if (typeof currency !== 'string' || !/^[A-Z]{3}$/.test(currency)) return undefined;
  return { timeZone, weightUnit, currency };
}

/** The user's saved settings, or the defaults. */
export async function readSettings(db: SettingsDb, userId: string): Promise<UserSettings> {
  const { rows } = await db.query(
    'SELECT time_zone, weight_unit, currency FROM user_settings WHERE user_id = $1',
    [userId],
  );
  const row = rows[0];
  if (!row) return { ...DEFAULT_SETTINGS };
  return (
    parseSettings({
      timeZone: row['time_zone'],
      weightUnit: row['weight_unit'],
      currency: row['currency'],
    }) ?? { ...DEFAULT_SETTINGS }
  );
}

/** Saves (inserts or replaces) the user's settings. */
export async function saveSettings(
  db: SettingsDb,
  userId: string,
  settings: UserSettings,
): Promise<void> {
  await db.query(
    `INSERT INTO user_settings (user_id, time_zone, weight_unit, currency) VALUES ($1, $2, $3, $4)
     ON CONFLICT (user_id) DO UPDATE SET time_zone = $2, weight_unit = $3, currency = $4, updated_at = now()`,
    [userId, settings.timeZone, settings.weightUnit, settings.currency],
  );
}

/** The signed-in user's id (`req.user.id`), or undefined: the router answers 401 then. */
function userOf(req: Request): string | undefined {
  const user: unknown = (req as { user?: unknown }).user;
  return typeof user === 'object' &&
    user !== null &&
    'id' in user &&
    typeof user.id === 'string' &&
    user.id !== ''
    ? user.id
    : undefined;
}

/** `get` answers the settings (`saved: false` while the user has none, which is when the app shows its first-run guide); `put` saves them. */
export function settingsHandlers(db: SettingsDb) {
  return {
    async get(req: Request, res: Response) {
      const userId = userOf(req);
      if (!userId) return void res.status(401).json({ error: 'Sign in first' });
      const { rows } = await db.query('SELECT 1 FROM user_settings WHERE user_id = $1', [userId]);
      res.json({ settings: await readSettings(db, userId), saved: rows.length > 0 });
    },
    async put(req: Request, res: Response) {
      const userId = userOf(req);
      if (!userId) return void res.status(401).json({ error: 'Sign in first' });
      const settings = parseSettings(req.body);
      if (!settings) return void res.status(400).json({ error: INVALID_MESSAGE });
      await saveSettings(db, userId, settings);
      res.json({ settings, saved: true });
    },
  };
}
