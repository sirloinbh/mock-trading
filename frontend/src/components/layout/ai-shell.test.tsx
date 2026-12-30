// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/layout/
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, expect, test, vi } from 'vitest';

import { AiShell } from './ai-shell';

afterEach(() => {
  vi.unstubAllGlobals();
});

function sseResponse(...events: unknown[]) {
  const body = events.map((event) => `data: ${JSON.stringify(event)}\n\n`).join('');
  return new Response(body, { status: 200, headers: { 'content-type': 'text/event-stream' } });
}

function openPanel() {
  render(
    <MemoryRouter initialEntries={['/workouts']}>
      <AiShell origin="https://ai.daysofme.com" />
    </MemoryRouter>,
  );
  fireEvent.click(screen.getByRole('button', { name: 'AI assistant' }));
}

function ask(text: string) {
  fireEvent.change(screen.getByRole('textbox', { name: 'Message' }), { target: { value: text } });
  fireEvent.click(screen.getByRole('button', { name: 'Send' }));
}

const addWorkout = {
  type: 'tool_call',
  id: 't1',
  app: 'workout-memo',
  tool: 'add_workout',
  input: { name: 'Run' },
  readOnly: false,
  needsConfirmation: true,
};

test('there is no button where no AI service exists', () => {
  render(
    <MemoryRouter>
      <AiShell origin={null} />
    </MemoryRouter>,
  );
  expect(screen.queryByRole('button', { name: 'AI assistant' })).toBeNull();
});

test('a read tool runs without a question and the answer streams in', async () => {
  const fetchMock = vi.fn().mockResolvedValue(
    sseResponse(
      { type: 'tool_call', id: 't1', app: 'workout-memo', tool: 'list_workouts', input: {}, readOnly: true },
      { type: 'tool_result', id: 't1', ok: true, summary: '2 workouts' },
      { type: 'text', delta: 'You did 2 workouts.' },
      { type: 'done', conversationId: 'c1' },
    ),
  );
  vi.stubGlobal('fetch', fetchMock);
  openPanel();
  ask('What did I do?');
  expect(await screen.findByText('You did 2 workouts.')).toBeInTheDocument();
  expect(screen.getByText('workout-memo: list_workouts')).toBeInTheDocument();
  expect(screen.getByText('2 workouts')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Allow' })).toBeNull();
  const body = JSON.parse((fetchMock.mock.calls[0] as [string, RequestInit])[1].body as string);
  expect(body.context.page).toBe('/workouts');
});

test('a tool that changes data waits for Allow, then confirms with the server', async () => {
  const fetchMock = vi
    .fn()
    .mockResolvedValueOnce(sseResponse(addWorkout, { type: 'done', conversationId: 'c1' }))
    .mockResolvedValueOnce(new Response(null, { status: 204 }));
  vi.stubGlobal('fetch', fetchMock);
  openPanel();
  ask('Add a run');
  fireEvent.click(await screen.findByRole('button', { name: 'Allow' }));
  await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
  const [url, init] = fetchMock.mock.calls[1] as [string, RequestInit];
  expect(url).toBe('https://ai.daysofme.com/api/chat/confirm');
  expect(JSON.parse(init.body as string)).toEqual({ conversationId: 'c1', callId: 't1', approve: true });
  expect(screen.queryByRole('button', { name: 'Allow' })).toBeNull();
});

test('Refuse sends approve false and marks the call refused', async () => {
  const fetchMock = vi
    .fn()
    .mockResolvedValueOnce(sseResponse(addWorkout, { type: 'done', conversationId: 'c1' }))
    .mockResolvedValueOnce(new Response(null, { status: 204 }));
  vi.stubGlobal('fetch', fetchMock);
  openPanel();
  ask('Add a run');
  fireEvent.click(await screen.findByRole('button', { name: 'Refuse' }));
  await waitFor(() => expect(screen.getByText(/Refused/)).toBeInTheDocument());
  const init = (fetchMock.mock.calls[1] as [string, RequestInit])[1];
  expect(JSON.parse(init.body as string).approve).toBe(false);
});

test('the monthly limit is shown as a status message', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(sseResponse({ type: 'limit', message: 'The monthly AI limit is reached.' })),
  );
  openPanel();
  ask('Hello');
  expect(await screen.findByRole('status')).toHaveTextContent('The monthly AI limit is reached.');
});

test('a failed request shows an alert', async () => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('failed')));
  openPanel();
  ask('Hello');
  expect(await screen.findByRole('alert')).toHaveTextContent('Cannot reach the AI service');
});

// A request that waits for its answer until it is aborted, then rejects like a real fetch does.
function pendingUntilAborted(signal: AbortSignal | undefined) {
  return new Promise<Response>((_resolve, reject) => {
    signal?.addEventListener('abort', () => reject(new DOMException('The request was aborted', 'AbortError')));
  });
}

// The cancelled turn settles through promise callbacks only (the rejected fetch, then catch and finally), and
// nothing on screen shows when it is done. A zero-delay task runs only after every queued promise callback, so
// this waits for exactly that, on a fast or a loaded machine alike; act() then renders any state it changed.
function settlePromises() {
  return act(() => new Promise<void>((resolve) => setTimeout(resolve, 0)));
}

test('a turn cancelled by New conversation does not end the busy state of the next turn', async () => {
  const fetchMock = vi
    .fn()
    .mockImplementation((_url: string, init: RequestInit) => pendingUntilAborted(init.signal as AbortSignal));
  vi.stubGlobal('fetch', fetchMock);
  openPanel();
  ask('first');
  await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
  fireEvent.click(screen.getByRole('button', { name: 'New conversation' }));
  ask('second');
  await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
  // Let the cancelled first request settle, so a wrong busy reset would have happened by now.
  await settlePromises();
  fireEvent.change(screen.getByRole('textbox', { name: 'Message' }), { target: { value: 'third' } });
  // With a draft typed, Send is disabled only while the second turn is still busy.
  expect(screen.getByRole('button', { name: 'Send' })).toHaveAttribute('aria-disabled', 'true');
  fireEvent.click(screen.getByRole('button', { name: 'Send' }));
  await settlePromises();
  expect(fetchMock).toHaveBeenCalledTimes(2);
});

test('closing the panel keeps the conversation and the draft', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(sseResponse({ type: 'text', delta: 'Hello there.' }, { type: 'done', conversationId: 'c1' })),
  );
  openPanel();
  ask('Hi');
  expect(await screen.findByText('Hello there.')).toBeInTheDocument();
  fireEvent.change(screen.getByRole('textbox', { name: 'Message' }), { target: { value: 'half a sentence' } });
  fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  fireEvent.click(screen.getByRole('button', { name: 'AI assistant' }));
  expect(await screen.findByText('Hello there.')).toBeInTheDocument();
  expect(screen.getByRole('textbox', { name: 'Message' })).toHaveValue('half a sentence');
});

// jsdom does no layout: give the log element a size and remember where it is scrolled to.
function sizeLog(log: HTMLElement, { scrollHeight, clientHeight }: { scrollHeight: number; clientHeight: number }) {
  let top = 0;
  Object.defineProperty(log, 'scrollHeight', { configurable: true, get: () => scrollHeight });
  Object.defineProperty(log, 'clientHeight', { configurable: true, get: () => clientHeight });
  Object.defineProperty(log, 'scrollTop', { configurable: true, get: () => top, set: (value: number) => (top = value) });
}

test('the conversation scrolls to the newest message', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(sseResponse({ type: 'text', delta: 'Done.' }, { type: 'done', conversationId: 'c1' })));
  openPanel();
  const log = screen.getByRole('log');
  sizeLog(log, { scrollHeight: 900, clientHeight: 300 });
  ask('Hi');
  expect(await screen.findByText('Done.')).toBeInTheDocument();
  expect(log.scrollTop).toBe(900);
});

test('the conversation stays where the user scrolled to', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(sseResponse({ type: 'text', delta: 'Done.' }, { type: 'done', conversationId: 'c1' })));
  openPanel();
  const log = screen.getByRole('log');
  sizeLog(log, { scrollHeight: 900, clientHeight: 300 });
  fireEvent.scroll(log); // scrollTop is 0: the user is far from the bottom
  ask('Hi');
  expect(await screen.findByText('Done.')).toBeInTheDocument();
  expect(log.scrollTop).toBe(0);
});

// The real server holds the stream open while it waits for Allow and sends `done` only afterwards, so the
// conversation id has to arrive before `done` (a `start` event) for the first message of a conversation.
function heldStream() {
  const encoder = new TextEncoder();
  let controller!: ReadableStreamDefaultController<Uint8Array>;
  const body = new ReadableStream<Uint8Array>({
    start: (c) => {
      controller = c;
    },
  });
  const send = (event: unknown) => controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
  const response = new Response(body, { status: 200, headers: { 'content-type': 'text/event-stream' } });
  return { response, send, close: () => controller.close() };
}

test('Allow works while the stream is still open: the conversation id comes with the start event', async () => {
  const stream = heldStream();
  const fetchMock = vi
    .fn()
    .mockResolvedValueOnce(stream.response)
    .mockResolvedValueOnce(new Response(null, { status: 204 }));
  vi.stubGlobal('fetch', fetchMock);
  openPanel();
  ask('Add a run');
  stream.send({ type: 'start', conversationId: 'c1' });
  stream.send(addWorkout);
  fireEvent.click(await screen.findByRole('button', { name: 'Allow' }));
  await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
  const [url, init] = fetchMock.mock.calls[1] as [string, RequestInit];
  expect(url).toBe('https://ai.daysofme.com/api/chat/confirm');
  expect(JSON.parse(init.body as string)).toEqual({ conversationId: 'c1', callId: 't1', approve: true });
  stream.send({ type: 'tool_result', id: 't1', ok: true, summary: 'Added' });
  stream.send({ type: 'done', conversationId: 'c1' });
  stream.close();
  expect(await screen.findByText('Added')).toBeInTheDocument();
});

test('Allow without a conversation id shows an error instead of doing nothing', async () => {
  const stream = heldStream();
  vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(stream.response));
  openPanel();
  ask('Add a run');
  stream.send(addWorkout);
  fireEvent.click(await screen.findByRole('button', { name: 'Allow' }));
  expect(await screen.findByRole('alert')).toHaveTextContent(/start a new conversation/i);
  stream.close();
});

test('a failed confirm shows the error and marks the call failed', async () => {
  const stream = heldStream();
  vi.stubGlobal(
    'fetch',
    vi
      .fn()
      .mockResolvedValueOnce(stream.response)
      .mockResolvedValueOnce(new Response(JSON.stringify({ error: 'No change is waiting for an answer' }), { status: 404 })),
  );
  openPanel();
  ask('Add a run');
  stream.send({ type: 'start', conversationId: 'c1' });
  stream.send(addWorkout);
  fireEvent.click(await screen.findByRole('button', { name: 'Allow' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('No change is waiting for an answer');
  stream.close();
});

test.each([
  ['a network error', () => Promise.reject(new TypeError('failed')), 'Cannot reach the AI service'],
  ['a server error', () => Promise.resolve(json({ error: 'Try later' }, 503)), 'Try later'],
])('after %s on Allow the buttons come back and the answer can be sent again (#381)', async (_name, fail, message) => {
  const stream = heldStream();
  const fetchMock = vi
    .fn()
    .mockResolvedValueOnce(stream.response)
    .mockImplementationOnce(fail)
    .mockResolvedValueOnce(new Response(null, { status: 204 }));
  vi.stubGlobal('fetch', fetchMock);
  openPanel();
  ask('Add a run');
  stream.send({ type: 'start', conversationId: 'c1' });
  stream.send(addWorkout);
  fireEvent.click(await screen.findByRole('button', { name: 'Allow' }));
  expect(await screen.findByRole('alert')).toHaveTextContent(message);
  expect(screen.getByRole('button', { name: 'Refuse' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Allow' }));
  await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(3));
  expect(screen.queryByRole('alert')).toBeNull();
  expect(screen.queryByRole('button', { name: 'Allow' })).toBeNull();
  stream.close();
});

test('a result that arrived through the stream stays when the confirm request fails (#381)', async () => {
  const stream = heldStream();
  let fail!: (cause: Error) => void;
  vi.stubGlobal(
    'fetch',
    vi
      .fn()
      .mockResolvedValueOnce(stream.response)
      .mockReturnValueOnce(new Promise<Response>((_resolve, reject) => (fail = reject))),
  );
  openPanel();
  ask('Add a run');
  stream.send({ type: 'start', conversationId: 'c1' });
  stream.send(addWorkout);
  fireEvent.click(await screen.findByRole('button', { name: 'Allow' }));
  stream.send({ type: 'tool_result', id: 't1', ok: true, summary: 'Added' });
  expect(await screen.findByText('Added')).toBeInTheDocument();
  fail(new TypeError('failed'));
  expect(await screen.findByRole('alert')).toBeInTheDocument();
  expect(screen.getByText(/· Done/)).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Allow' })).toBeNull();
  stream.close();
});

// Quick capture (#1313): one sentence, a list to confirm, only the approved ones run.
const proposals = [
  { id: 'p1', app: 'workout_memo', tool: 'add_workout', input: { name: 'Bench', weight: 60 } },
  { id: 'p2', app: 'health_log', tool: 'add_meal', input: { name: 'Kimchi stew', amount: 9000 } },
];

function openCapture() {
  render(
    <MemoryRouter initialEntries={['/']}>
      <AiShell origin="https://ai.daysofme.com" />
    </MemoryRouter>,
  );
  fireEvent.click(screen.getByRole('button', { name: 'AI assistant' }));
  fireEvent.click(screen.getByRole('radio', { name: 'Quick capture' }));
}

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

test('quick capture proposes records, runs only the approved ones, and lists the results (#1313)', async () => {
  const fetchMock = vi
    .fn()
    .mockResolvedValueOnce(json({ captureId: 'c1', proposals, note: '' }))
    .mockResolvedValueOnce(json({ results: [{ id: 'p1', ok: true, summary: 'Added Bench' }] }));
  vi.stubGlobal('fetch', fetchMock);
  openCapture();
  fireEvent.change(screen.getByLabelText('What did you do?'), { target: { value: 'bench 60kg and lunch' } });
  fireEvent.click(screen.getByRole('button', { name: 'Review' }));

  expect(await screen.findByText('Workout memo: Add workout')).toBeInTheDocument();
  expect(screen.getByRole('checkbox', { name: 'Workout memo: Add workout' })).toHaveAccessibleDescription(
    'Name Bench Weight 60',
  );
  const [first, second] = fetchMock.mock.calls as [string, RequestInit][];
  if (!first) throw new Error('expected one capture request');
  expect(first[0]).toBe('https://ai.daysofme.com/api/chat/capture');
  expect(JSON.parse(first[1].body as string)).toEqual({ text: 'bench 60kg and lunch' });
  expect(first[1].headers).toMatchObject({ 'x-requested-with': 'ai-shell' });
  expect(second).toBeUndefined();

  fireEvent.click(screen.getByRole('checkbox', { name: /Health log: Add meal/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Record 1 item' }));
  expect(await screen.findByText('Done: Added Bench')).toBeInTheDocument();
  const confirmCall = fetchMock.mock.calls[1] as [string, RequestInit];
  expect(confirmCall[0]).toBe('https://ai.daysofme.com/api/chat/capture/confirm');
  expect(JSON.parse(confirmCall[1].body as string)).toEqual({ captureId: 'c1', approve: ['p1'] });
});

test('quick capture writes nothing before confirmation and can be cancelled (#1313)', async () => {
  const fetchMock = vi.fn().mockResolvedValueOnce(json({ captureId: 'c1', proposals, note: '' }));
  vi.stubGlobal('fetch', fetchMock);
  openCapture();
  fireEvent.change(screen.getByLabelText('What did you do?'), { target: { value: 'bench' } });
  fireEvent.click(screen.getByRole('button', { name: 'Review' }));
  await screen.findByRole('button', { name: 'Record 2 items' });
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  expect(screen.queryByRole('button', { name: /Record/ })).toBeNull();
  expect(fetchMock).toHaveBeenCalledTimes(1);
});

test('quick capture says so when nothing can be recorded, and shows a refusal (#1313)', async () => {
  const fetchMock = vi
    .fn()
    .mockResolvedValueOnce(json({ captureId: 'c1', proposals: [], note: 'No app fits that.' }))
    .mockResolvedValueOnce(json({ error: 'Too many requests' }, 429));
  vi.stubGlobal('fetch', fetchMock);
  openCapture();
  const field = screen.getByLabelText('What did you do?');
  fireEvent.change(field, { target: { value: 'hello' } });
  fireEvent.click(screen.getByRole('button', { name: 'Review' }));
  expect(await screen.findByText('No app fits that.')).toHaveAttribute('role', 'status');
  fireEvent.click(screen.getByRole('button', { name: 'Review' }));
  expect(await screen.findByText('Too many requests')).toHaveAttribute('role', 'alert');
});

test('a sentence being typed survives a switch to chat and back (#1313)', () => {
  vi.stubGlobal('fetch', vi.fn());
  openCapture();
  fireEvent.change(screen.getByLabelText('What did you do?'), { target: { value: 'half a sentence' } });
  fireEvent.click(screen.getByRole('radio', { name: 'Chat' }));
  expect(screen.getByRole('textbox', { name: 'Message' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('radio', { name: 'Quick capture' }));
  expect(screen.getByLabelText('What did you do?')).toHaveValue('half a sentence');
});

async function closeAndReopen() {
  fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  return () => fireEvent.click(screen.getByRole('button', { name: 'AI assistant' }));
}

test('closing the panel during review keeps the sentence, the proposals and what was left out (#363)', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(json({ captureId: 'c1', proposals, note: '' })));
  openCapture();
  fireEvent.change(screen.getByLabelText('What did you do?'), { target: { value: 'bench and lunch' } });
  fireEvent.click(screen.getByRole('button', { name: 'Review' }));
  fireEvent.click(await screen.findByRole('checkbox', { name: /Health log: Add meal/ }));
  const reopen = await closeAndReopen();
  reopen();
  expect(screen.getByLabelText('What did you do?')).toHaveValue('bench and lunch');
  expect(screen.getByRole('checkbox', { name: /Workout memo: Add workout/ })).toBeChecked();
  expect(screen.getByRole('checkbox', { name: /Health log: Add meal/ })).not.toBeChecked();
  expect(screen.getByRole('button', { name: 'Record 1 item' })).toBeInTheDocument();
});

test('a confirm that finishes while the panel is closed shows its result, and Cancel waits for it (#363)', async () => {
  let answer!: (response: Response) => void;
  const fetchMock = vi
    .fn()
    .mockResolvedValueOnce(json({ captureId: 'c1', proposals, note: '' }))
    .mockReturnValueOnce(new Promise<Response>((resolve) => (answer = resolve)));
  vi.stubGlobal('fetch', fetchMock);
  openCapture();
  fireEvent.change(screen.getByLabelText('What did you do?'), { target: { value: 'bench and lunch' } });
  fireEvent.click(screen.getByRole('button', { name: 'Review' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Record 2 items' }));
  const cancel = screen.getByRole('button', { name: 'Cancel' });
  expect(cancel).toHaveAttribute('aria-disabled', 'true');
  fireEvent.click(cancel);
  expect(screen.getByRole('button', { name: 'Recording…' })).toBeInTheDocument();
  for (const box of screen.getAllByRole('checkbox')) expect(box).toBeDisabled();

  const reopen = await closeAndReopen();
  answer(
    json({
      results: [
        { id: 'p1', ok: true, summary: 'Added Bench' },
        { id: 'p2', ok: false, summary: 'Kimchi stew was refused' },
      ],
    }),
  );
  await settlePromises();
  reopen();
  expect(await screen.findByText('Done: Added Bench')).toBeInTheDocument();
  // The sentence and the values that were not recorded stay, so nothing has to be typed from memory (project-standards#1870).
  const list = screen.getByRole('list', { name: 'What was recorded' });
  expect(list).toHaveTextContent('Failed: Kimchi stew was refused');
  expect(list).toHaveTextContent('Health log: Add mealNameKimchi stewAmount9000');
  expect(list).not.toHaveTextContent('Weight');
  expect(screen.getByText('Some records could not be created. Record only the failed ones again.')).toBeInTheDocument();
  expect(screen.getByLabelText('What did you do?')).toHaveValue('bench and lunch');
  expect(screen.queryByRole('button', { name: /Record/ })).toBeNull();
});

test('a full record clears the sentence, but not text typed meanwhile (project-standards#1870)', async () => {
  const results = proposals.map(({ id }) => ({ id, ok: true, summary: `Added ${id}` }));
  let answer!: (response: Response) => void;
  const fetchMock = vi
    .fn()
    .mockResolvedValueOnce(json({ captureId: 'c1', proposals, note: '' }))
    .mockResolvedValueOnce(json({ results }))
    .mockResolvedValueOnce(json({ captureId: 'c2', proposals, note: '' }))
    .mockReturnValueOnce(new Promise<Response>((resolve) => (answer = resolve)));
  vi.stubGlobal('fetch', fetchMock);
  openCapture();
  const field = screen.getByLabelText('What did you do?');
  fireEvent.change(field, { target: { value: 'bench and lunch ' } });
  fireEvent.click(screen.getByRole('button', { name: 'Review' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Record 2 items' }));
  expect(await screen.findByText('Recorded.')).toBeInTheDocument();
  expect(field).toHaveValue('');

  fireEvent.change(field, { target: { value: 'bench and lunch' } });
  fireEvent.click(screen.getByRole('button', { name: 'Review' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Record 2 items' }));
  fireEvent.change(field, { target: { value: 'the next thing' } });
  answer(json({ results }));
  expect(await screen.findByText('Recorded.')).toBeInTheDocument();
  expect(field).toHaveValue('the next thing');
});

// The answer of shared-ai to a person who has not accepted the current terms (#399).
const consentUrl = 'https://auth.daysofme.com/consent?returnTo=https%3A%2F%2Fmemo.daysofme.com%2F';
const refusal = (body: object) => json({ error: 'Accept the terms first', ...body }, 403);

test('a refusal for missing consent links to the consent page, in the chat and in Quick capture (#399)', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(() => Promise.resolve(refusal({ code: 'consent_required', consentUrl }))),
  );
  openPanel();
  ask('Hi');
  expect(await screen.findByRole('link', { name: 'Open the consent page' })).toHaveAttribute('href', consentUrl);
  expect(screen.getByRole('alert')).toHaveTextContent('Accept the terms first');
  fireEvent.click(screen.getByRole('button', { name: 'New conversation' }));
  expect(screen.queryByRole('link', { name: 'Open the consent page' })).toBeNull();

  fireEvent.click(screen.getByRole('radio', { name: 'Quick capture' }));
  fireEvent.change(screen.getByRole('textbox', { name: 'What did you do?' }), { target: { value: 'Lunch 12' } });
  fireEvent.click(screen.getByRole('button', { name: 'Review' }));
  expect(await screen.findByRole('link', { name: 'Open the consent page' })).toHaveAttribute('href', consentUrl);
});

test.each([
  ['no address', { code: 'consent_required' }],
  ['another reason', { code: 'forbidden', consentUrl }],
  ['another site', { code: 'consent_required', consentUrl: 'https://auth.example.com/consent' }],
  ['plain http', { code: 'consent_required', consentUrl: 'http://auth.daysofme.com/consent' }],
  ['a script', { code: 'consent_required', consentUrl: 'javascript:alert(1)' }],
])('a refusal with %s stays plain text (#399)', async (_name, body) => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(refusal(body)));
  openPanel();
  ask('Hi');
  expect(await screen.findByRole('alert')).toHaveTextContent('Accept the terms first');
  expect(screen.queryByRole('link')).toBeNull();
});
