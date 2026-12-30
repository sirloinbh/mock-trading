// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/lib/
// Quick capture (project-standards#1313): shared-ai maps one sentence to proposed tool calls and runs only the
// approved ones. `POST /api/chat/capture` answers `{ captureId, proposals, note }` and `POST /api/chat/capture/confirm`
// answers `{ results }`. Same cookie and guard header as the AI chat. Proposals expire after 10 minutes.

import { errorFrom, withTimeout } from './ai-chat';

export type CaptureProposal = { id: string; app: string; tool: string; input: unknown };
export type Proposed = { captureId: string; proposals: CaptureProposal[]; note: string };
export type CaptureResult = { id: string; ok: boolean; summary: string };

// Reading the sentence takes one full answer of the model, and a confirm writes up to ten records one after another (#381).
const TIMEOUT_MS = 120_000;

function post<T>(origin: string, path: string, body: unknown, timeoutMessage: string): Promise<T> {
  return withTimeout(TIMEOUT_MS, timeoutMessage, async (signal) => {
    let response: Response;
    try {
      response = await fetch(`${origin}${path}`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'x-requested-with': 'ai-shell', 'content-type': 'application/json' },
        body: JSON.stringify(body),
        signal,
      });
    } catch {
      throw new Error('Cannot reach the AI service');
    }
    if (!response.ok) throw await errorFrom(response, origin, 'The AI service could not do that');
    return (await response.json()) as T;
  });
}

/** Asks what the sentence would record. Nothing is recorded yet. */
export const proposeCapture = (origin: string, text: string) =>
  post<Proposed>(
    origin,
    '/api/chat/capture',
    { text },
    'The AI service did not answer in time. Try again.',
  );

/** Runs the approved proposals of one capture. */
export const confirmCapture = (origin: string, captureId: string, approve: string[]) =>
  post<{ results: CaptureResult[] }>(
    origin,
    '/api/chat/capture/confirm',
    { captureId, approve },
    'The AI service did not answer in time. Some records may already be saved, so check the apps first.',
  );

/** "workout_memo" → "Workout memo", "weightKg" → "Weight kg", "userID" → "User ID". */
export const nameText = (name: string) => {
  const text = name
    .replace(
      /([a-z0-9])([A-Z])(?![A-Z])/g,
      (_, before: string, letter: string) => `${before} ${letter.toLowerCase()}`,
    )
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .trim();
  return text.charAt(0).toUpperCase() + text.slice(1);
};

/** One value of a proposal for people: a plain value has one line, a list or a group one line per entry. */
export type ValueRow = { label: string; lines: string[] };

const isGroup = (value: unknown): value is object => value !== null && typeof value === 'object';

const isEmpty = (value: unknown): boolean =>
  value === null ||
  value === undefined ||
  value === '' ||
  (isGroup(value) && Object.values(value).every(isEmpty));

/** A value on one line: "60", "Reps: 5, Weight kg: 60". A group inside a group stands in brackets. */
function lineOf(value: unknown, nested = false): string {
  if (!isGroup(value)) return typeof value === 'boolean' ? (value ? 'Yes' : 'No') : String(value);
  const text = Object.entries(value)
    .filter(([, part]) => !isEmpty(part))
    .map(([key, part]) => (Array.isArray(value) ? '' : `${nameText(key)}: `) + lineOf(part, true))
    .join(', ');
  return nested ? `(${text})` : text;
}

/** The values of a proposal as labelled rows, without the empty ones (#388). */
export function valueRows(input: unknown): ValueRow[] {
  if (!isGroup(input)) return isEmpty(input) ? [] : [{ label: 'Value', lines: [lineOf(input)] }];
  return Object.entries(input)
    .filter(([, value]) => !isEmpty(value))
    .map(([key, value]) => ({
      label: nameText(key),
      lines:
        Array.isArray(value) && value.some(isGroup)
          ? value.filter((item) => !isEmpty(item)).map((item) => lineOf(item))
          : isGroup(value) && !Array.isArray(value)
            ? Object.entries(value)
                .filter(([, part]) => !isEmpty(part))
                .map(([name, part]) => `${nameText(name)}: ${lineOf(part, true)}`)
            : [lineOf(value)],
    }));
}

/**
 * The values as "label: value" texts, as before `valueRows`. home still builds its own list from them, so an update
 * of the kit must not take them away. Use `valueRows` for new code.
 * @deprecated
 */
export function valueLines(input: unknown): string[] {
  if (!isGroup(input)) return [String(input)];
  return Object.entries(input)
    .filter(([, value]) => value !== null && value !== undefined && value !== '')
    .map(
      ([key, value]) =>
        `${key.charAt(0).toUpperCase()}${key.slice(1).replace(/[_-]+/g, ' ')}: ${isGroup(value) ? JSON.stringify(value) : String(value)}`,
    );
}
