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
  return render(
    <QueryClientProvider client={client}>
      <LevelPage goal="Strength" />
    </QueryClientProvider>,
  );
}

afterEach(async () => {
  cleanup();
  focusManager.setFocused(undefined);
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

test('a re-plan needs a reason before it is sent', async () => {
  const fetch = vi.fn((_url: string) => Promise.resolve(json(fixed)));
  renderPage(fetch);
  fireEvent.click(await screen.findByRole('button', { name: 'Re-plan Lift total from the latest result' }));
  expect(screen.getAllByRole('alert').find((el) => el.textContent)?.textContent).toBe('Enter a reason for the re-plan.');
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
