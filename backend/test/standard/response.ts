// Managed file. Edit it in sirloinbh/project-standards templates/app/backend/test/standard/
// Checks a real API answer against the operation table (#1336), so the published OpenAPI document and what the API sends
// cannot drift apart. The table is the one backend/src/openapi.ts builds the document from:
//
//   import { operations } from '../src/openapi.js';
//   const { status, data } = await call('/api/items/1');
//   expectResponse(operations, 'GET /api/items/:id', { status, data });
//
// The status must be one the route documents; a success answer must match the route's `response` Zod schema (`responses` for a
// further success status; the same one the document describes) and carry no field the schema leaves out; any other answer must be
// the shared error shape `{ error: string }`.
import assert from 'node:assert/strict';
import { isDeepStrictEqual } from 'node:util';

import { errorStatuses, type Operation, responseOf, successStatuses } from '../../src/standard/openapi.js';

export type Answer = { status: number; data: unknown };

/** What is wrong with `answer` for `route`, as short lines; an empty list means it matches the table. */
export function responseProblems(operations: Record<string, Operation>, route: string, answer: Answer): string[] {
  const op = operations[route];
  if (!op) return [`${route}: the route is not in the operation table`];
  const success = successStatuses(op);
  if (success.includes(answer.status)) {
    const body = responseOf(op, answer.status);
    if (!body) return [];
    const result = body[1].safeParse(answer.data);
    if (result.success) {
      // Zod drops unknown keys while parsing, so a changed body means the answer has fields the document does not describe.
      if (isDeepStrictEqual(result.data, answer.data)) return [];
      return [`${route} ${answer.status}: the answer has fields, or values, that the response schema does not describe`];
    }
    return result.error.issues.map((issue) => `${route} ${answer.status}: ${issue.path.join('.') || '(body)'} ${issue.message}`);
  }
  if (!errorStatuses(op).includes(answer.status)) {
    return [`${route}: status ${answer.status} is not documented (documented: ${[...success, ...errorStatuses(op)].join(', ')})`];
  }
  const data = answer.data as { error?: unknown } | null;
  if (typeof data !== 'object' || data === null || typeof data.error !== 'string') {
    return [`${route} ${answer.status}: an error answer must be { error: string }`];
  }
  return [];
}

/** Fails the test with every problem found. */
export function expectResponse(operations: Record<string, Operation>, route: string, answer: Answer): void {
  assert.deepEqual(responseProblems(operations, route, answer), []);
}
