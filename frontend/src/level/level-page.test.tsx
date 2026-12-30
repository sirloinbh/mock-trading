// Managed file. Edit it in sirloinbh/project-standards templates/query/frontend/src/level/
import { focusManager, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';

import { createQueryClient } from '../lib/query';
import { draftTargets, ladderRows, type LevelView, previewStatus } from './level-model';
import { LevelPage } from './level-page';

// The Level menu page (project-standards #1268). Every number here is made up. Only @testing-library/react is used,
// because not every app lists @testing-library/user-event (#1274).
const dates = (n: number) => ({ start: `${2026 + n}-01-01`, end: `${2027 + n}-01-01` });
const lift = {
  id: 1,
  key: 'lift',
  label: 'Lift total',
  kind: 'curve' as const,
  direction: 'up' as const,
  unit: 'kg',
  roundingUnit: 5,
  curve: 'linear' as const,
  baseline: 100,
  final: 210,
  table: null,
  bandMin: null,
  bandMax: null,
  items: [],
};
const targets = [100, 110, 120, 130, 140, 150, 160, 170, 180, 190, 200, 210];
const fixed: LevelView = {
  today: '2028-03-01',
  fixed: true,
  fixedOn: '2026-12-20',
  lv0Start: '2026-11-29',
  lv1Start: '2027-01-01',
  currentLevel: 2,
  version: 1,
  metrics: [lift],
  plan: targets.map((target, level) => ({ metricId: 1, level, ...dates(level), target, items: [] })),
  results: [{ id: 1, metricId: 1, level: 1, value: 112, itemKey: null, measuredOn: '2027-06-01' }],
  ladder: targets.map((target, level) => ({
    level,
    ...dates(level),
    rate: level === 1 ? 1.2 : null,
    status: level === 1 ? 'over' : null,
    late: false,
    metrics: [{ metricId: 1, target, actual: level === 1 ? 112 : null, rate: level === 1 ? 1.2 : null, status: level === 1 ? 'over' : null, measuredOn: level === 1 ? '2027-06-01' : null }],
  })),
  revisions: [],
  subGoals: [],
  links: [],
};
const draft: LevelView = { ...fixed, fixed: false, fixedOn: null, version: 0, plan: [], ladder: [], results: [], currentLevel: 0, today: '2026-12-10' };

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

function renderPage(fetch: ReturnType<typeof vi.fn>) {
  vi.stubGlobal('fetch', fetch);
  const client = createQueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <LevelPage goal="Strength" />
    </QueryClientProvider>,
  );
  return client;
}

afterEach(async () => {
  cleanup();
  focusManager.setFocused(undefined);
  window.history.replaceState(null, '', '/');
  await new Promise((resolve) => setTimeout(resolve, 0));
  vi.unstubAllGlobals();
});

test('the model formats the ladder of a metric and previews a status with the shared formulas', () => {
  const rows = ladderRows(fixed, lift);
  expect(rows[1]).toMatchObject({ level: 1, target: '110 kg', actual: '112 kg', status: 'over' });
  expect(rows[2]).toMatchObject({ target: '120 kg', actual: null, status: null });
  expect(previewStatus(fixed, lift, 2, 118)).toBe('partial');
  expect(previewStatus(fixed, lift, 2, 120)).toBe('met');
  expect(draftTargets({ ...lift, baseline: null })).toBeNull();
  expect(draftTargets(lift)).toEqual(targets);
});

test('a fixed plan shows the current level, the ladder, and saves a result for the current level', async () => {
  const fetch = vi.fn((url: string, init?: RequestInit) => Promise.resolve(init?.method === 'POST' ? json({ id: 2 }, 201) : json(fixed)));
  renderPage(fetch);

  const ladder = await screen.findByRole('list', { name: 'Strength: Lift total' });
  expect(within(ladder).getAllByRole('listitem')).toHaveLength(12);
  expect(within(ladder).getByText('112 kg')).toBeTruthy();
  expect(ladder.querySelector('[aria-current="step"]')?.id).toBe('lv2');
  expect(screen.getByText('No changes yet. This is the original plan (version 1).')).toBeTruthy();

  fireEvent.change(screen.getByRole('textbox', { name: 'Lift total in kg' }), { target: { value: '118' } });
  expect(screen.getByText('This result would be')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Save result' }));
  await waitFor(() => expect(fetch).toHaveBeenCalledWith('/api/level/results', expect.objectContaining({ method: 'POST' })));
  const body = JSON.parse(String(fetch.mock.calls.find(([url]) => url === '/api/level/results')?.[1]?.body));
  expect(body).toEqual({ metricId: 1, level: 2, value: 118, measuredOn: '2028-03-01' });
});

/** The message linked to an input that is marked as wrong. */
const fieldMessage = (input: HTMLElement) => (input.getAttribute('aria-invalid') === 'true' ? document.getElementById(input.getAttribute('aria-describedby') ?? '')?.textContent : undefined);

test('a re-plan needs a reason before it is sent', async () => {
  const fetch = vi.fn((_url: string) => Promise.resolve(json(fixed)));
  renderPage(fetch);
  fireEvent.click(await screen.findByRole('button', { name: 'Re-plan Lift total from the latest result' }));
  expect(fieldMessage(screen.getByRole('textbox', { name: 'Reason for a re-plan of Lift total' }))).toBe('Enter a reason for the re-plan.');
  expect(fetch.mock.calls.some(([url]) => url === '/api/level/replan')).toBe(false);
});

test('before the plan is fixed the setup screen shows the computed targets and saves the metrics', async () => {
  const fetch = vi.fn((_url: string, init?: RequestInit) => Promise.resolve(init?.method === 'PUT' ? json(draft) : json(draft)));
  renderPage(fetch);

  expect(await screen.findByText('Lv0 setup')).toBeTruthy();
  expect(screen.getByText(/Lv0 100 kg · Lv1 110 kg/)).toBeTruthy();
  // Each date has a visible label tied to its input (#1282), not only an aria-label.
  for (const [name, role] of [
    ['Lv0 starts on', 'textbox'],
    ['Lv1 starts on', 'combobox'],
  ] as const) {
    const label = screen.getByText(name, { selector: 'label' });
    expect(document.getElementById(label.getAttribute('for') ?? '')).toBe(screen.getByRole(role, { name }));
  }
  fireEvent.click(screen.getByRole('button', { name: 'Save setup' }));
  await waitFor(() => expect(fetch.mock.calls.some(([url]) => url === '/api/level/setup')).toBe(true));
  const body = JSON.parse(String(fetch.mock.calls.find(([url]) => url === '/api/level/setup')?.[1]?.body));
  expect(body.metrics[0]).toMatchObject({ key: 'lift', kind: 'curve', curve: 'linear', baseline: 100, final: 210, roundingUnit: 5 });
});

const setupBodies = (fetch: ReturnType<typeof vi.fn>) =>
  fetch.mock.calls.filter(([url]) => url === '/api/level/setup').map(([, init]) => JSON.parse(String((init as RequestInit).body)) as { metrics: { id: number | null; key: string }[]; confirmRemoved: number[] });

test('a changed key is saved with the metric id, so its results stay (#1786)', async () => {
  const fetch = vi.fn((_url: string, _init?: RequestInit) => Promise.resolve(json({ ...draft, results: fixed.results })));
  renderPage(fetch);
  fireEvent.change(await screen.findByRole('textbox', { name: /^Key/ }), { target: { value: 'total' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save setup' }));
  await waitFor(() => expect(setupBodies(fetch)).toHaveLength(1));
  expect(setupBodies(fetch)[0]).toMatchObject({ metrics: [{ id: 1, key: 'total' }], confirmRemoved: [] });
  expect(screen.queryByRole('dialog')).toBeNull();
});

test('removing a metric with results asks first and names the metric and the count (#1786)', async () => {
  const fetch = vi.fn((_url: string, _init?: RequestInit) => Promise.resolve(json({ ...draft, results: fixed.results })));
  renderPage(fetch);
  fireEvent.click(await screen.findByRole('button', { name: 'Remove Lift total' }));
  fireEvent.click(screen.getByRole('button', { name: 'Add a metric' }));
  fireEvent.click(screen.getByRole('button', { name: 'Save setup' }));
  const dialog = await screen.findByRole('dialog');
  expect(dialog.textContent).toContain('Lift total with 1 recorded result.');
  expect(setupBodies(fetch)).toHaveLength(0);
  fireEvent.click(within(dialog).getByRole('button', { name: 'Remove and save' }));
  await waitFor(() => expect(setupBodies(fetch)).toHaveLength(1));
  expect(setupBodies(fetch)[0]).toMatchObject({ metrics: [{ id: null }], confirmRemoved: [1] });
});

test('with an unsaved edit the plan cannot be fixed, and the reason is shown (#1787)', async () => {
  const fetch = vi.fn((_url: string, _init?: RequestInit) => Promise.resolve(json(draft)));
  renderPage(fetch);
  const button = await screen.findByRole<HTMLButtonElement>('button', { name: 'Fix the plan' });
  expect(button.disabled).toBe(false);
  const final = screen.getByRole('textbox', { name: 'Final value (Lv11)' });
  fireEvent.change(final, { target: { value: '300' } });
  expect(button.disabled).toBe(true);
  expect(screen.getByText('The setup has changes that are not saved. Save the setup first.')).toBeTruthy();
  fireEvent.change(final, { target: { value: '210' } });
  expect(button.disabled).toBe(false);
  // A metric that is not saved yet counts as well.
  fireEvent.click(screen.getByRole('button', { name: 'Add a metric' }));
  expect(button.disabled).toBe(true);
});

test('after a save the plan can be fixed, new metrics included (#1787)', async () => {
  let view: LevelView = { ...draft, metrics: [] };
  const fetch = vi.fn((_url: string, init?: RequestInit) => {
    if (init?.method === 'PUT') view = { ...draft, metrics: [{ ...lift, id: 9 }] };
    return Promise.resolve(json(view));
  });
  renderPage(fetch);
  for (const [name, value] of [
    ['Name', 'Lift total'],
    [/^Key/, 'lift'],
    [/^Unit/, 'kg'],
    [/^Baseline/, '100'],
    [/^Final value/, '210'],
    ['Rounding unit', '5'],
  ] as const)
    fireEvent.change(await screen.findByRole('textbox', { name }), { target: { value } });
  const button = screen.getByRole<HTMLButtonElement>('button', { name: 'Fix the plan' });
  expect(button.disabled).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: 'Save setup' }));
  await waitFor(() => expect(button.disabled).toBe(false));
});

test('fixing the plan shows the final targets and dates and asks first (#1787)', async () => {
  // Without a baseline the plan starts from the latest Lv0 result.
  const view = { ...draft, metrics: [{ ...lift, baseline: null }], results: [{ id: 1, metricId: 1, level: 0, value: 100, itemKey: null, measuredOn: '2026-12-01' }] };
  const fetch = vi.fn((_url: string, _init?: RequestInit) => Promise.resolve(json(view)));
  renderPage(fetch);
  fireEvent.click(await screen.findByRole('button', { name: 'Fix the plan' }));
  const dialog = await screen.findByRole('dialog');
  expect(dialog.textContent).toContain('The setup cannot be opened again.');
  expect(dialog.textContent).toContain('Lv0 starts on 2026-11-29, Lv1 on 2027-01-01.');
  expect(dialog.textContent).toContain('Lift total: Lv0 100 kg · Lv1 110 kg');
  const fixes = () => fetch.mock.calls.filter(([url]) => url === '/api/level/plan').length;
  expect(fixes()).toBe(0);
  fireEvent.click(within(dialog).getByRole('button', { name: 'Fix the plan' }));
  await waitFor(() => expect(fixes()).toBe(1));
});

test('Lv1 can only start on a January 1 after Lv0 (#1788)', async () => {
  const fetch = vi.fn((_url: string, _init?: RequestInit) => Promise.resolve(json(draft)));
  renderPage(fetch);
  const lv1 = await screen.findByRole<HTMLSelectElement>('combobox', { name: 'Lv1 starts on' });
  expect([...lv1.options].map((o) => o.value)).toEqual(['2027-01-01', '2028-01-01', '2029-01-01', '2030-01-01', '2031-01-01']);
  fireEvent.change(lv1, { target: { value: '2028-01-01' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save setup' }));
  await waitFor(() => expect(fetch.mock.calls.some(([url]) => url === '/api/level/setup')).toBe(true));
  const body = JSON.parse(String(fetch.mock.calls.find(([url]) => url === '/api/level/setup')?.[1]?.body));
  expect(body.lv1Start).toBe('2028-01-01');
});

test('a failed refresh keeps the setup form and what was typed, and a retry removes the message (#1791)', async () => {
  let down = false;
  const fetch = vi.fn((_url: string) => Promise.resolve(down ? json({ error: 'The server is restarting' }, 503) : json(draft)));
  const client = renderPage(fetch);
  fireEvent.change(await screen.findByRole('textbox', { name: 'Final value (Lv11)' }), { target: { value: '300' } });
  down = true;
  await client.refetchQueries();
  expect(await screen.findByText(/could not be refreshed.*The server is restarting/)).toBeTruthy();
  expect(screen.getByRole<HTMLInputElement>('textbox', { name: 'Final value (Lv11)' }).value).toBe('300');
  down = false;
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
  await waitFor(() => expect(screen.queryByText(/could not be refreshed/)).toBeNull());
  expect(screen.getByRole<HTMLInputElement>('textbox', { name: 'Final value (Lv11)' }).value).toBe('300');
});

test('a first load that fails shows only the failure and a retry (#1791)', async () => {
  const fetch = vi.fn((_url: string) => Promise.resolve(json({ error: 'The server is restarting' }, 503)));
  renderPage(fetch);
  expect(await screen.findByText('The server is restarting')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy();
  expect(screen.queryByText('Lv0 setup')).toBeNull();
  expect(screen.queryByRole('status', { name: 'Loading the levels' })).toBeNull();
});

/** A server that holds `view` and answers a write through `write`, which returns the next view. */
function server(view: LevelView, write: (view: LevelView, url: string, init: RequestInit) => LevelView) {
  let current = view;
  return vi.fn((url: string, init?: RequestInit) => {
    if (init?.method && init.method !== 'GET') current = write(current, url, init);
    return Promise.resolve(json(init?.method && init.method !== 'GET' ? { ok: true } : current));
  });
}
const sent = (fetch: ReturnType<typeof vi.fn>, method: string) => fetch.mock.calls.filter(([, init]) => (init as RequestInit | undefined)?.method === method) as [string, RequestInit][];
const typo = { id: 7, metricId: 1, level: 2, value: 1450, itemKey: null, measuredOn: '2028-02-01' };

test('a wrong result is found and deleted after a confirmation, and focus goes to the list (#1792)', async () => {
  const fetch = server({ ...fixed, results: [...fixed.results, typo] }, (view) => ({ ...view, results: fixed.results }));
  renderPage(fetch);
  const list = await screen.findByRole('region', { name: 'Recorded results' });
  expect(within(list).getAllByRole('listitem').map((li) => li.textContent)[0]).toContain('Lv2 · 1,450 kg');
  const open = within(list).getByRole('button', { name: /^Delete 1,450 kg of/ });
  fireEvent.click(open);
  fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Cancel' }));
  await waitFor(() => expect(document.activeElement).toBe(open));
  expect(sent(fetch, 'DELETE')).toHaveLength(0);
  fireEvent.click(open);
  fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Delete' }));
  await waitFor(() => expect(within(list).queryByText(/1,450 kg/)).toBeNull());
  expect(sent(fetch, 'DELETE').map(([url]) => url)).toEqual(['/api/level/results/7']);
  expect(await within(list).findByText('Result deleted.')).toBeTruthy();
  expect(document.activeElement).toBe(within(list).getByRole('heading', { name: 'Recorded results' }));
});

test('a long result list starts with the latest five (#1792)', async () => {
  const results = Array.from({ length: 8 }, (_, i) => ({ ...typo, id: i + 1, value: 100 + i, measuredOn: `2028-01-0${i + 1}` }));
  renderPage(vi.fn((_url: string) => Promise.resolve(json({ ...fixed, results }))));
  const list = await screen.findByRole('region', { name: 'Recorded results' });
  expect(within(list).getAllByRole('listitem').map((li) => /(\d+) kg/.exec(li.textContent)?.[1])).toEqual(['107', '106', '105', '104', '103']);
  fireEvent.click(within(list).getByRole('button', { name: 'Show all 8' }));
  expect(within(list).getAllByRole('listitem')).toHaveLength(8);
});

const goal = { id: 3, level: 2, block: 1, title: 'Bench 80', startDate: '2028-01-01', deadline: '2028-03-20', metricId: null, target: 80, actual: 70, done: true, status: null };

test('a sub-goal is renamed from its row with its other values kept, and can be deleted (#1792, #1918)', async () => {
  const fetch = server({ ...fixed, subGoals: [goal] }, (view, _url, init) => ({ ...view, subGoals: init.method === 'DELETE' ? [] : [{ ...goal, title: 'Bench 85' }] }));
  renderPage(fetch);
  const press = (button: HTMLElement) => {
    button.focus();
    fireEvent.click(button);
  };
  const edit = await screen.findByRole('button', { name: 'Edit Bench 80' });
  press(edit);
  expect(document.activeElement).toBe(screen.getByRole('textbox', { name: 'Title' }));
  press(screen.getByRole('button', { name: 'Cancel' }));
  expect(screen.queryByRole('textbox', { name: 'Title' })).toBeNull();
  expect(document.activeElement).toBe(edit);

  press(edit);
  fireEvent.change(screen.getByRole('textbox', { name: 'Title' }), { target: { value: 'Bench 85' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save sub-goal' }));
  expect(await screen.findByText('Sub-goal saved.')).toBeTruthy();
  const [url, init] = sent(fetch, 'PUT')[0] ?? [];
  expect(url).toBe('/api/level/sub-goals/3');
  expect(JSON.parse(String(init?.body))).toMatchObject({ title: 'Bench 85', done: true, block: 1, target: 80, actual: 70, deadline: '2028-03-20' });
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Edit Bench 85' }));

  const open = screen.getByRole('button', { name: 'Delete Bench 85' });
  press(open);
  fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Cancel' }));
  await waitFor(() => expect(document.activeElement).toBe(open));
  expect(sent(fetch, 'DELETE')).toHaveLength(0);
  press(open);
  fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Delete' }));
  expect(await screen.findByText('Sub-goal deleted.')).toBeTruthy();
  expect(sent(fetch, 'DELETE').map(([u]) => u)).toEqual(['/api/level/sub-goals/3']);
  expect(screen.queryByText('Bench 85')).toBeNull();
  expect(document.activeElement).toBe(screen.getByRole('group', { name: 'Sub-goals' }));
});

const posted = (fetch: ReturnType<typeof vi.fn>) => sent(fetch, 'POST').map(([, init]) => JSON.parse(String(init.body ?? 'null')) as unknown);

test('a result goes to the level of its measured date, and a past level can be completed late (#1793)', async () => {
  const fetch = server({ ...fixed, today: '2028-01-01' }, (view) => view);
  renderPage(fetch);
  const level = await screen.findByRole<HTMLSelectElement>('combobox', { name: 'For level' });
  expect([...level.options].map((o) => o.text)).toEqual(['Lv0', 'Lv1', 'Lv2']);
  expect(level.value).toBe('2');
  // Measured on December 31, entered on January 1. 110 meets Lv1 but not Lv2, so the preview follows the level.
  fireEvent.change(screen.getByRole('textbox', { name: 'Lift total in kg' }), { target: { value: '110' } });
  fireEvent.change(screen.getByRole('textbox', { name: 'Measured on' }), { target: { value: '2027-12-31' } });
  expect(level.value).toBe('1');
  expect(screen.getByText('This result would be').textContent).toContain('Met');
  fireEvent.click(screen.getByRole('button', { name: 'Save result' }));
  await waitFor(() => expect(posted(fetch)).toEqual([{ metricId: 1, level: 1, value: 110, measuredOn: '2027-12-31' }]));

  // Chosen by hand: Lv1 with today's date, and a change of the date keeps the choice.
  expect(await screen.findByText('Result saved for Lv1.')).toBeTruthy();
  fireEvent.change(screen.getByRole('textbox', { name: 'Lift total in kg' }), { target: { value: '110' } });
  fireEvent.change(level, { target: { value: '1' } });
  fireEvent.change(screen.getByRole('textbox', { name: 'Measured on' }), { target: { value: '2028-01-01' } });
  expect(level.value).toBe('1');
  await waitFor(() => expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Save result' }).disabled).toBe(false));
  fireEvent.click(screen.getByRole('button', { name: 'Save result' }));
  await waitFor(() => expect(posted(fetch)[1]).toEqual({ metricId: 1, level: 1, value: 110, measuredOn: '2028-01-01' }));
});

/** The card with this title. */
const card = (title: string) => screen.getByText(title, { selector: '[data-slot="card-title"]' }).closest<HTMLElement>('[data-slot="card"]') ?? document.body;

test('each setup action has its message in its own card, and a retry that succeeds removes the error (#1794)', async () => {
  let refuse = true;
  const fetch = vi.fn((url: string, init?: RequestInit) => Promise.resolve(init?.method && url === '/api/level/plan' && refuse ? json({ error: 'Add a baseline first.' }, 400) : json(draft)));
  renderPage(fetch);
  fireEvent.click(await screen.findByRole('button', { name: 'Save setup' }));
  expect((await within(card('Lv0 setup')).findByText('Setup saved.')).getAttribute('role')).toBe('status');
  const fix = async () => {
    fireEvent.click(within(card('Fix the plan')).getByRole('button', { name: 'Fix the plan' }));
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Fix the plan' }));
  };
  await fix();
  expect((await within(card('Fix the plan')).findByText('Add a baseline first.')).getAttribute('role')).toBe('alert');
  refuse = false;
  await fix();
  await waitFor(() => expect(screen.queryByText('Add a baseline first.')).toBeNull());

  fireEvent.change(screen.getByRole('textbox', { name: 'Lift total in kg' }), { target: { value: '101' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save result' }));
  expect(await within(card('Lv0 measurements')).findByText('Result saved for Lv0.')).toBeTruthy();
  expect(posted(fetch).at(-1)).toEqual({ metricId: 1, level: 0, value: 101, measuredOn: '2026-12-10' });
});

test('a failed sub-goal tick shows its error, and the next success removes it (#1794)', async () => {
  let refuse = true;
  const fetch = vi.fn((_url: string, init?: RequestInit) => Promise.resolve(init?.method === 'PUT' && refuse ? json({ error: 'Try again later.' }, 503) : json({ ...fixed, subGoals: [goal] })));
  renderPage(fetch);
  const box = await screen.findByRole('checkbox', { name: 'Bench 80' });
  fireEvent.click(box);
  expect(await screen.findByText('Try again later.')).toBeTruthy();
  refuse = false;
  fireEvent.click(box);
  await waitFor(() => expect(screen.queryByText('Try again later.')).toBeNull());
});

test('each form marks the wrong input, links its message and focuses the first one on every submit (#1795)', async () => {
  const fetch = vi.fn((_url: string, _init?: RequestInit) => Promise.resolve(json({ ...fixed, subGoals: [goal] })));
  renderPage(fetch);
  const box = (name: string | RegExp) => screen.getByRole('textbox', { name });
  await screen.findByRole('button', { name: 'Change target' });
  const submit = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

  submit('Change target');
  expect(fieldMessage(box('New target (kg)'))).toBe('Enter a number.');
  expect(fieldMessage(box('Reason'))).toBe('Enter a reason.');
  expect(document.activeElement).toBe(box('New target (kg)'));
  fireEvent.change(box('New target (kg)'), { target: { value: '125' } });
  submit('Change target');
  expect(fieldMessage(box('New target (kg)'))).toBeUndefined();
  expect(document.activeElement).toBe(box('Reason'));
  // The same mistake again: focus comes back to the input, so its message is read again.
  screen.getByRole('button', { name: 'Change target' }).focus();
  submit('Change target');
  expect(document.activeElement).toBe(box('Reason'));

  submit('Add sub-goal');
  expect(fieldMessage(box('Sub-goal'))).toBe('Enter a title.');
  fireEvent.change(box('Sub-goal'), { target: { value: 'Squat 100' } });
  fireEvent.change(box('Deadline'), { target: { value: '2020-01-01' } });
  submit('Add sub-goal');
  expect(fieldMessage(box('Deadline'))).toBe('The deadline must not be before the start date.');

  submit('Add link');
  expect(fieldMessage(box('Label'))).toBe('Enter a label.');
  submit('Save result');
  expect(fieldMessage(box('Lift total in kg'))).toBe('Enter a number.');

  submit('Edit Bench 80');
  fireEvent.change(box('Title'), { target: { value: ' ' } });
  submit('Save sub-goal');
  expect(fieldMessage(box('Title'))).toBe('Enter a title.');
  expect(document.activeElement).toBe(box('Title'));
  expect(fetch.mock.calls.every(([, init]) => (init?.method ?? 'GET') === 'GET')).toBe(true);
});

test('a control keeps focus while its save runs, and a second press sends nothing (#1796)', async () => {
  const steps = { ...lift, id: 2, key: 'steps', label: 'First steps', kind: 'milestone' as const, curve: null, baseline: null, final: null, roundingUnit: null };
  const view = { ...fixed, metrics: [steps], plan: [{ metricId: 2, level: 1, ...dates(1), target: 1, items: [{ key: 'one', title: 'Join a gym', level: 1 }] }], results: [] };
  let release = () => {};
  const fetch = vi.fn((_url: string, init?: RequestInit) => (init?.method === 'POST' ? new Promise<Response>((resolve) => (release = () => resolve(json({ id: 1 }, 201)))) : Promise.resolve(json(view))));
  renderPage(fetch);
  const box = await screen.findByRole('checkbox', { name: 'Lv1 · Join a gym' });
  box.focus();
  fireEvent.click(box);
  await waitFor(() => expect(sent(fetch, 'POST')).toHaveLength(1));
  expect(document.activeElement).toBe(box);
  expect((box as HTMLButtonElement).disabled).toBe(false);
  fireEvent.click(box);
  expect(sent(fetch, 'POST')).toHaveLength(1);
  release();

  fireEvent.change(screen.getByRole('textbox', { name: 'Label' }), { target: { value: 'Rest' } });
  const add = screen.getByRole<HTMLButtonElement>('button', { name: 'Add link' });
  add.focus();
  fireEvent.click(add);
  await waitFor(() => expect(add.getAttribute('aria-disabled')).toBe('true'));
  expect(add.disabled).toBe(false);
  expect(document.activeElement).toBe(add);
  fireEvent.click(add);
  expect(sent(fetch, 'POST')).toHaveLength(2);
  release();
});

test('after a removal, focus goes to the next remove button and then to the add button (#1796)', async () => {
  const links = [1, 2].map((id) => ({ id, level: 2, targetProject: 'home', targetLevel: 1, kind: 'related' as const, label: `Goal ${id}` }));
  const fetch = server({ ...fixed, links }, (view, url) => ({ ...view, links: view.links.filter((l) => !url.endsWith(`/${l.id}`)) }));
  renderPage(fetch);
  const press = async (name: string) => {
    const button = await screen.findByRole('button', { name });
    button.focus();
    fireEvent.click(button);
  };
  await press('Remove Goal 1');
  await waitFor(() => expect(document.activeElement?.id).toBe('link-remove-2'));
  await waitFor(() => expect(document.activeElement?.getAttribute('aria-disabled')).toBeNull());
  await press('Remove Goal 2');
  await waitFor(() => expect(document.activeElement?.id).toBe('link-add'));
});

test('removing a metric in the setup moves focus to the next one, then to "Add a metric" (#1796)', async () => {
  renderPage(vi.fn((_url: string) => Promise.resolve(json({ ...draft, metrics: [lift, { ...lift, id: 2, key: 'run', label: 'Run' }] }))));
  const press = (name: string) => {
    const button = screen.getByRole('button', { name });
    button.focus();
    fireEvent.click(button);
  };
  await screen.findByRole('button', { name: 'Remove Run' });
  press('Remove Run');
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Remove Lift total' }));
  press('Remove Lift total');
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Add a metric' }));
});

test('a number the setup cannot read is reported and nothing is saved (#1789)', async () => {
  const fetch = vi.fn((_url: string, _init?: RequestInit) => Promise.resolve(json(draft)));
  renderPage(fetch);
  const baseline = await screen.findByRole<HTMLInputElement>('textbox', { name: /^Baseline/ });
  fireEvent.change(baseline, { target: { value: '1,200' } });
  expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Fix the plan' }).disabled).toBe(true);
  expect(fieldMessage(baseline)).toBeUndefined();
  fireEvent.click(screen.getByRole('button', { name: 'Save setup' }));
  expect(fieldMessage(baseline)).toBe('Enter a number.');
  expect(document.activeElement).toBe(baseline);
  expect(setupBodies(fetch)).toHaveLength(0);
  // The message goes with the mistake, and an empty baseline is still allowed.
  fireEvent.change(baseline, { target: { value: '' } });
  expect(fieldMessage(baseline)).toBeUndefined();
  fireEvent.change(screen.getByRole('combobox', { name: 'Curve' }), { target: { value: 'table' } });
  const table = screen.getByRole('textbox', { name: /^12 values/ });
  fireEvent.change(table, { target: { value: '1, 2, , 4, 5, 6, 7, 8, 9, 10, 11, 12' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save setup' }));
  expect(fieldMessage(table)).toBe('Enter 12 numbers, separated by commas.');
  fireEvent.change(table, { target: { value: '1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save setup' }));
  await waitFor(() => expect(setupBodies(fetch)).toHaveLength(1));
  expect(setupBodies(fetch)[0]?.metrics[0]).toMatchObject({ baseline: null, table: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] });
});

test('each milestone line the setup cannot read is named, and a title may contain a bar (#1789)', async () => {
  const fetch = vi.fn((_url: string, _init?: RequestInit) => Promise.resolve(json(draft)));
  renderPage(fetch);
  fireEvent.change(await screen.findByRole('combobox', { name: 'Kind' }), { target: { value: 'milestone' } });
  const items = screen.getByRole('textbox', { name: /^Items/ });
  fireEvent.change(items, { target: { value: '1 | first | First | with a bar\n\n2 | second\n12 | third | Third\n3 | Bad Key | Fourth' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save setup' }));
  expect(fieldMessage(items)).toBe('Line 3: write level | key | title. Line 4: the level is a number from 1 to 11. Line 5: the key uses lowercase letters, digits, - and _.');
  expect(document.activeElement).toBe(items);
  expect(setupBodies(fetch)).toHaveLength(0);
  fireEvent.change(items, { target: { value: '1 | first | First | with a bar\n2 | second | Second' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save setup' }));
  await waitFor(() => expect(setupBodies(fetch)).toHaveLength(1));
  expect(setupBodies(fetch)[0]?.metrics[0]).toMatchObject({
    items: [
      { level: 1, key: 'first', title: 'First | with a bar' },
      { level: 2, key: 'second', title: 'Second' },
    ],
  });
});

test('another metric replaces the entry form and the result list of the first one (#1792)', async () => {
  const run = { ...lift, id: 2, key: 'run', label: 'Run', unit: 'km' };
  const ladder = fixed.ladder.map((row) => ({ ...row, metrics: [...row.metrics, ...row.metrics.map((m) => ({ ...m, metricId: 2 }))] }));
  renderPage(vi.fn((_url: string) => Promise.resolve(json({ ...fixed, metrics: [lift, run], ladder }))));
  await screen.findByRole('form', { name: 'Record a result of Lift total' });
  fireEvent.click(screen.getByText('Run'));
  expect(await screen.findByRole('form', { name: 'Record a result of Run' })).toBeTruthy();
  expect(screen.queryByRole('form', { name: 'Record a result of Lift total' })).toBeNull();
  expect(screen.getAllByRole('heading', { name: 'Recorded results' })).toHaveLength(1);
});

test('a link to a level scrolls to it and focuses it once the ladder is shown (#1798)', async () => {
  const scrolled: string[] = [];
  const original = Object.getOwnPropertyDescriptor(Element.prototype, 'scrollIntoView');
  Element.prototype.scrollIntoView = function (this: Element) {
    scrolled.push(this.id);
  };
  try {
    window.history.replaceState(null, '', '/level#lv3');
    const client = renderPage(vi.fn((_url: string) => Promise.resolve(json(fixed))));
    await waitFor(() => expect(document.activeElement?.id).toBe('lv3'));
    expect(scrolled).toEqual(['lv3']);
    await client.refetchQueries();
    expect(scrolled).toEqual(['lv3']);
  } finally {
    if (original) Object.defineProperty(Element.prototype, 'scrollIntoView', original);
    else Reflect.deleteProperty(Element.prototype, 'scrollIntoView');
  }
});
