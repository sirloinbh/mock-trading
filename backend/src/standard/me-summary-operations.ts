// Managed file. Edit it in sirloinbh/project-standards templates/me-summary/backend/src/standard/
// The API document entry of `GET /api/me/summary` (standard/me-summary.ts), with the answer it sends (#1926). The service
// route for shared-auth is outside /api, so it is not in the document.
//
//   export const operations = { ...meSummaryOperations, ... };   // in backend/src/openapi.ts
import { z } from 'zod/v4';

import type { Operation } from './openapi.js';

const table = z.object({ table: z.string(), count: z.int(), lastActivityAt: z.string().nullable() });
const summary = z.object({ app: z.string(), generatedAt: z.string(), total: z.int(), lastActivityAt: z.string().nullable(), tables: z.array(table).max(100) });

export const meSummaryOperations: Record<string, Operation> = {
  'GET /api/me/summary': {
    summary: "Count the signed-in user's records for the account center",
    response: ['MeSummary', summary],
    status: [200, 401, 503],
  },
};
