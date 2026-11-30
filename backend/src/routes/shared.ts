import type { Pool } from 'pg';

export type Db = Pick<Pool, 'query'>;

// Every error leaves the API in one shape: `{ error: string }` with a message in English
// (docs/directory-rules.md "API" in sirloinbh/project-standards). The error handler, the JSON 404 and the
// id and date helpers are the central file standard/http.ts (#309). Handlers answer 404 for a missing
// target with `throw new HttpError(404, 'Textbook not found')` and read path ids with `parseId`.
// Re-export only what the app uses, so knip finds no unused export (#1271): add `HttpError`, `parseId`,
// `sendError` or `serviceDate` here with the first route that needs it.
export { createErrorHandler, notFound, requestLog, serviceDate } from '../standard/http.js';
