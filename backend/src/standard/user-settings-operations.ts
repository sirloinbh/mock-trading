// Managed file. Edit it in sirloinbh/project-standards templates/user-settings/backend/src/standard/
// The API document entries of the shared settings routes (standard/user-settings.ts), with the answers they send (#1926).
//
//   export const operations = { ...settingsOperations, ... };   // in backend/src/openapi.ts
import { z } from 'zod/v4';

import type { Operation } from './openapi.js';

const settings = z.object({ timeZone: z.string(), weightUnit: z.enum(['kg', 'lb']), currency: z.string().regex(/^[A-Z]{3}$/) });
const answer = z.object({ settings, saved: z.boolean() });

export const settingsOperations: Record<string, Operation> = {
  'GET /api/settings': {
    summary: "Read the signed-in user's time zone, weight unit and currency (saved: false until they save)",
    response: ['Settings', answer],
    status: [200],
  },
  'PUT /api/settings': {
    summary: "Save the signed-in user's time zone, weight unit and currency",
    body: ['SettingsInput', settings],
    response: ['Settings', answer],
    status: [200, 400],
  },
};
