import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, expect, test, vi } from 'vitest';

import { MockJournal } from './mock-journal';
import { mockKey } from './mock-query';
import { renderWithQuery, testQueryClient } from './test/query';
import { unexpectedRequest } from './test/unexpected';

const entry = (id: number, extra: Record<string, unknown> = {}) => ({
  id,
  security: { id: 1, symbol: '005930', name: 'Samsung Electronics' },
  side: 'buy',
  quantity: '10.00000000',
  amountKrw: 706_000,
  note: null,
  reviewNote: null,
  createdAt: '2026-11-09T01:30:00.000Z',
  result: null,
  ...extra,
});

let calls: { method: string; url: string; body?: unknown }[];
let page: { entries: unknown[]; hasMore: boolean };

beforeEach(() => {
  calls = [];
  page = {
    entries: [
      entry(3, {
        side: 'sell',
        result: { kind: 'realized', gainKrw: -1234 },
      }),
      entry(2, {
        note: 'Earnings look strong',
        reviewNote: 'Too early to judge',
        result: { kind: 'current', gainKrw: 20_000 },
      }),
      entry(1),
    ],
    hasMore: false,
  };
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init: RequestInit = {}) => {
      const method = init.method ?? 'GET';
      const body = typeof init.body === 'string' ? JSON.parse(init.body) : undefined;
      calls.push({ method, url, body });
      if (method === 'GET' && url === '/api/mock/accounts/7/orders/journal') {
        return new Response(JSON.stringify(page));
      }
      if (method === 'PATCH' && url === '/api/mock/accounts/7/orders/1/notes') {
        return new Response(JSON.stringify({ order: entry(1, body) }));
      }
      return unexpectedRequest(method, url);
    }),
  );
});

test('shows the orders on a timeline by day, each with its notes and a result badge', async () => {
  renderWithQuery(<MockJournal accountId={7} />);
  const day = await screen.findByRole('region', { name: '2026-11-09' });
  const items = within(
    within(day).getByRole('list', { name: 'Trades on 2026-11-09' }),
  ).getAllByRole('listitem');
  expect(items).toHaveLength(3);
  expect(items[0]).toHaveTextContent('Realized -₩1,234');
  expect(items[1]).toHaveTextContent('If sold at the latest price +₩20,000');
  expect(within(items[1]!).getByLabelText('Why I placed this order')).toHaveValue(
    'Earnings look strong',
  );
  expect(within(items[1]!).getByLabelText('Looking back')).toHaveValue('Too early to judge');
  expect(items[2]).toHaveTextContent('No result yet (no saved close)');
  expect(within(items[2]!).getByLabelText('Why I placed this order')).toHaveValue('');
});

test('orders of different days sit under their own day heading (#40)', async () => {
  page = {
    entries: [entry(2, { createdAt: '2026-11-10T01:30:00.000Z' }), entry(1)],
    hasMore: false,
  };
  renderWithQuery(<MockJournal accountId={7} />);
  await screen.findByRole('region', { name: '2026-11-10' });
  expect(
    screen.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent),
  ).toEqual(['2026-11-10', '2026-11-09']);
});

test('a note edited in place saves once when the field loses focus and shows Saved (#40)', async () => {
  renderWithQuery(<MockJournal accountId={7} />);
  const day = await screen.findByRole('region', { name: '2026-11-09' });
  const item = within(within(day).getAllByRole('listitem')[2]!);
  const field = item.getByLabelText('Looking back');
  fireEvent.change(field, { target: { value: 'Worked out' } });
  fireEvent.blur(field);
  expect(await item.findByText('Saved')).toHaveAttribute('role', 'status');
  const patches = calls.filter((call) => call.method === 'PATCH');
  expect(patches).toEqual([
    {
      method: 'PATCH',
      url: '/api/mock/accounts/7/orders/1/notes',
      body: { reviewNote: 'Worked out' },
    },
  ]);
  // Leaving the field again without a change sends nothing more.
  fireEvent.blur(field);
  expect(calls.filter((call) => call.method === 'PATCH')).toHaveLength(1);
});

/** Holds every PATCH until it is released, and keeps the notes like the server: only the fields sent change. */
function holdSaves() {
  const { fetch: original } = globalThis;
  const waiting: (() => void)[] = [];
  const stored: Record<string, unknown> = entry(1);
  page = { entries: [stored], hasMore: false };
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init: RequestInit = {}) => {
      if (init.method === 'PATCH') {
        await new Promise<void>((resolve) => waiting.push(resolve));
        Object.assign(stored, JSON.parse(init.body as string));
      }
      return original(url, init);
    }),
  );
  const release = async () => {
    await waitFor(() => expect(waiting.length).toBeGreaterThan(0));
    act(() => waiting.shift()!());
  };
  return { stored, waiting, release };
}

const bodies = () => calls.filter((call) => call.method === 'PATCH').map((call) => call.body);

test('a second note saved while the first is in flight does not erase it (#148)', async () => {
  const { stored, waiting, release } = holdSaves();
  renderWithQuery(<MockJournal accountId={7} />);
  const why = await screen.findByLabelText('Why I placed this order');
  const back = screen.getByLabelText('Looking back');
  fireEvent.change(why, { target: { value: 'Earnings' } });
  fireEvent.blur(why);
  fireEvent.change(back, { target: { value: 'Worked out' } });
  fireEvent.blur(back);
  await waitFor(() => expect(waiting).toHaveLength(2));
  await release();
  await release();
  await waitFor(() => expect(screen.getAllByText('Saved')).toHaveLength(2));
  expect(bodies()).toEqual([{ note: 'Earnings' }, { reviewNote: 'Worked out' }]);
  expect(stored).toMatchObject({ note: 'Earnings', reviewNote: 'Worked out' });
  expect(why).toHaveValue('Earnings');
  expect(back).toHaveValue('Worked out');
});

test('text typed during a running save is saved next, and Saved waits for it (#148)', async () => {
  const { stored, waiting, release } = holdSaves();
  renderWithQuery(<MockJournal accountId={7} />);
  const field = await screen.findByLabelText('Looking back');
  fireEvent.change(field, { target: { value: 'First' } });
  fireEvent.blur(field);
  await waitFor(() => expect(waiting).toHaveLength(1));
  fireEvent.change(field, { target: { value: 'First and second' } });
  fireEvent.blur(field);
  await release();
  await waitFor(() => expect(waiting).toHaveLength(1));
  expect(screen.queryByText('Saved')).toBeNull();
  expect(field).toHaveValue('First and second');
  await release();
  expect(await screen.findByText('Saved')).toBeInTheDocument();
  expect(bodies()).toEqual([{ reviewNote: 'First' }, { reviewNote: 'First and second' }]);
  expect(stored['reviewNote']).toBe('First and second');
});

test('a refetched note replaces the text only while there is no unsaved edit (#148)', async () => {
  renderWithQuery(<MockJournal accountId={7} />);
  const why = (await screen.findAllByLabelText('Why I placed this order'))[1]!;
  const back = screen.getAllByLabelText('Looking back')[1]!;
  fireEvent.change(back, { target: { value: 'My unsaved edit' } });
  page = {
    entries: [entry(3), entry(2, { note: 'Newer note', reviewNote: 'Newer review' }), entry(1)],
    hasMore: false,
  };
  await act(() => testQueryClient().invalidateQueries({ queryKey: mockKey }));
  await waitFor(() => expect(why).toHaveValue('Newer note'));
  expect(back).toHaveValue('My unsaved edit');
  // Undoing the edit and leaving the field shows the newer note and sends nothing over it.
  fireEvent.change(back, { target: { value: 'Too early to judge' } });
  fireEvent.blur(back);
  expect(back).toHaveValue('Newer review');
  fireEvent.blur(why);
  expect(bodies()).toEqual([]);
});

test('a field left unchanged sends nothing on blur', async () => {
  renderWithQuery(<MockJournal accountId={7} />);
  const field = (await screen.findAllByLabelText('Why I placed this order'))[1];
  fireEvent.blur(field!);
  expect(calls.some((call) => call.method === 'PATCH')).toBe(false);
});

test('does not send a note over the limit', async () => {
  renderWithQuery(<MockJournal accountId={7} />);
  const field = (await screen.findAllByLabelText('Why I placed this order'))[2];
  fireEvent.change(field!, { target: { value: 'x'.repeat(1001) } });
  fireEvent.blur(field!);
  expect(await screen.findByText(/Keep each note to 1,000 characters or fewer/)).toBeTruthy();
  expect(calls.some((call) => call.method === 'PATCH')).toBe(false);
});

test('a refused save shows the reason on that field (#40)', async () => {
  const { fetch: original } = globalThis;
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init: RequestInit = {}) =>
      init.method === 'PATCH'
        ? new Response(JSON.stringify({ error: 'Order not found' }), { status: 404 })
        : original(url, init),
    ),
  );
  renderWithQuery(<MockJournal accountId={7} />);
  const field = (await screen.findAllByLabelText('Looking back'))[2];
  fireEvent.change(field!, { target: { value: 'Worked out' } });
  fireEvent.blur(field!);
  expect(await screen.findByText('Order not found')).toHaveAttribute('role', 'alert');
});

test('says so when there are no trades, and shows a skeleton while loading', async () => {
  page = { entries: [], hasMore: false };
  renderWithQuery(<MockJournal accountId={7} />);
  expect(screen.getByRole('status', { name: 'Loading the journal' })).toBeInTheDocument();
  expect(await screen.findByText('No trades yet.')).toBeTruthy();
});
