// Managed file. Edit it in sirloinbh/project-standards templates/user-settings/frontend/src/lib/
// Browser side of per-user settings (#1327): read and save the user's time zone, weight unit and currency through the app's own
// `/api/settings` (templates/user-settings backend), and format what the screens show. Stored values stay in the base unit (kg, the
// app's own currency amounts); only what is shown and typed changes. No package is needed. Docs: docs/user-settings.md in project-standards.
//
//   const { settings, saved } = await getSettings();      // saved === false: show the first-run guide with `suggestSettings()` filled in
//   await saveSettings(settings);                         // then trackAction('onboarding-done') from lib/feedback.ts, if the app has it
//   formatWeight(82.5, settings)  // "82.5 kg" or "181.9 lb"
//   formatMoney(12000, settings)  // "₩12,000" ("$12,000.00" for USD)
//   todayIn(settings)             // "2026-12-17" in the user's time zone
export type WeightUnit = 'kg' | 'lb';
export type UserSettings = { timeZone: string; weightUnit: WeightUnit; currency: string };
export type SettingsState = { settings: UserSettings; saved: boolean };

/** The owner's values, shown before a user chooses (the same as the backend's DEFAULT_SETTINGS). */
export const DEFAULT_SETTINGS: UserSettings = {
  timeZone: 'Asia/Seoul',
  weightUnit: 'kg',
  currency: 'KRW',
};
export const KG_PER_LB = 0.45359237;

/** The browser's own time zone (and the defaults for the rest), to prefill the first-run form. The user can change all three. */
export function suggestSettings(): UserSettings {
  let timeZone: string = DEFAULT_SETTINGS.timeZone;
  try {
    timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || timeZone;
  } catch {
    // Keep the default.
  }
  return { ...DEFAULT_SETTINGS, timeZone };
}

async function call(
  path: string,
  init: RequestInit,
  fetchImpl: typeof fetch,
): Promise<SettingsState> {
  let response: Response;
  try {
    response = await fetchImpl(path, { credentials: 'same-origin', ...init });
  } catch {
    throw new Error('Could not reach the server. Try again.');
  }
  const data = (await response.json().catch(() => null)) as {
    settings?: UserSettings;
    saved?: boolean;
    error?: unknown;
  } | null;
  if (!response.ok || !data?.settings) {
    throw new Error(
      typeof data?.error === 'string' && data.error
        ? data.error
        : 'The settings could not be loaded.',
    );
  }
  return { settings: data.settings, saved: data.saved === true };
}

/** The user's settings. `saved: false` means the user has not chosen yet: show the first-run guide. */
export function getSettings(fetchImpl: typeof fetch = fetch): Promise<SettingsState> {
  return call('/api/settings', {}, fetchImpl);
}

/** Saves all three settings. Rejects with an Error whose message is safe to show. */
export function saveSettings(
  settings: UserSettings,
  fetchImpl: typeof fetch = fetch,
): Promise<SettingsState> {
  return call(
    '/api/settings',
    {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(settings),
    },
    fetchImpl,
  );
}

/** A weight stored in kg, as the user's unit. */
export function displayWeight(kg: number, settings: Pick<UserSettings, 'weightUnit'>): number {
  return settings.weightUnit === 'lb' ? kg / KG_PER_LB : kg;
}

/** A weight the user typed in their unit, as kg for storage. */
export function toKg(typed: number, settings: Pick<UserSettings, 'weightUnit'>): number {
  return settings.weightUnit === 'lb' ? typed * KG_PER_LB : typed;
}

/** "82.5 kg" or "181.9 lb" (one decimal, trailing zero dropped). */
export function formatWeight(kg: number, settings: Pick<UserSettings, 'weightUnit'>): string {
  const value = Math.round(displayWeight(kg, settings) * 10) / 10;
  return `${value} ${settings.weightUnit}`;
}

/** An amount in the user's currency; `Intl` picks the symbol and the decimals (none for KRW). */
export function formatMoney(
  amount: number,
  settings: Pick<UserSettings, 'currency'>,
  locale?: string,
): string {
  return new Intl.NumberFormat(locale, { style: 'currency', currency: settings.currency }).format(
    amount,
  );
}

/** A date and time in the user's time zone. */
export function formatDateTime(
  value: Date | string | number,
  settings: Pick<UserSettings, 'timeZone'>,
  locale?: string,
): string {
  return new Intl.DateTimeFormat(locale, {
    timeZone: settings.timeZone,
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value));
}

/** Today's calendar date `YYYY-MM-DD` in the user's time zone, not the browser's or the server's. */
export function todayIn(
  settings: Pick<UserSettings, 'timeZone'>,
  now: Date | number = Date.now(),
): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: settings.timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(now));
}
