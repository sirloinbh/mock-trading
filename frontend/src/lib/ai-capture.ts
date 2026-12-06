// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/lib/
// Quick capture (project-standards#1313): shared-ai maps one sentence to proposed tool calls and runs only the
// approved ones. `POST /api/chat/capture` answers `{ captureId, proposals, note }` and `POST /api/chat/capture/confirm`
// answers `{ results }`. Same cookie and guard header as the AI chat. Proposals expire after 10 minutes.

export type CaptureProposal = { id: string; app: string; tool: string; input: unknown };
export type Proposed = { captureId: string; proposals: CaptureProposal[]; note: string };
export type CaptureResult = { id: string; ok: boolean; summary: string };

async function post<T>(origin: string, path: string, body: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${origin}${path}`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'x-requested-with': 'ai-shell', 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error('Cannot reach the AI service');
  }
  if (!response.ok) {
    const data = (await response.json().catch(() => null)) as { error?: unknown } | null;
    throw new Error(
      typeof data?.error === 'string' && data.error
        ? data.error
        : 'The AI service could not do that',
    );
  }
  return (await response.json()) as T;
}

/** Asks what the sentence would record. Nothing is recorded yet. */
export const proposeCapture = (origin: string, text: string) =>
  post<Proposed>(origin, '/api/chat/capture', { text });

/** Runs the approved proposals of one capture. */
export const confirmCapture = (origin: string, captureId: string, approve: string[]) =>
  post<{ results: CaptureResult[] }>(origin, '/api/chat/capture/confirm', { captureId, approve });

/** "workout_memo" → "Workout memo", "add_workout" → "Add workout". */
export const nameText = (name: string) => {
  const text = name.replace(/[_-]+/g, ' ').trim();
  return text.charAt(0).toUpperCase() + text.slice(1);
};

/** The values of a proposal as short "label: value" parts, for the confirmation list. */
export function valueLines(input: unknown): string[] {
  if (input === null || typeof input !== 'object') return [String(input)];
  return Object.entries(input as Record<string, unknown>)
    .filter(([, value]) => value !== null && value !== undefined && value !== '')
    .map(
      ([key, value]) =>
        `${nameText(key)}: ${typeof value === 'object' ? JSON.stringify(value) : String(value)}`,
    );
}
