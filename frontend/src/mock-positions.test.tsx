import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, expect, test, vi } from 'vitest';

import { MockPositions } from './mock-positions';
import { findLive, queryLive } from './test/live';
import { renderWithQuery } from './test/query';

const position = (over: Record<string, unknown> = {}) => ({
  id: 7,
  security: { id: 1, symbol: '005930', name: 'Samsung Electronics' },
  quantity: '14.00000000',
  strategy: 'undecided',
  strategyChosenAt: null,
  strategySource: null,
  openedAt: '2026-11-24T01:00:00.000Z',
  closedAt: null,
  buy: { price: '70100.0000', amountKrw: 981_400, feeKrw: 147 },
  sell: null,
  ...over,
});

let positions: unknown[];
let posts: { url: string; body: unknown }[];
let failStrategy: boolean;

beforeEach(() => {
  positions = [position()];
  posts = [];
  failStrategy = false;
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init?: RequestInit) => {
      const json = (body: unknown, status = 200) =>
        Promise.resolve(new Response(JSON.stringify(body), { status }));
      if (init?.method === 'POST') {
        posts.push({ url, body: JSON.parse(String(init.body)) });
        if (failStrategy)
          return json({ error: 'The strategy of this position was already chosen' }, 409);
        positions = [
          position({
            strategy: 'long_hold',
            strategyChosenAt: '2026-11-24T01:05:00.000Z',
            strategySource: 'web',
          }),
        ];
        return json({ position: positions[0] });
      }
      if (url.endsWith('/api/mock/accounts'))
        return json({ account: { id: 3 }, closedAccounts: [] });
      return json({ positions });
    }),
  );
});

test('shows an undecided position with both strategy buttons and sends the choice', async () => {
  renderWithQuery(<MockPositions />);
  const row = within(await screen.findByRole('listitem', { name: 'Samsung Electronics' }));
  expect(row.getByText('Undecided')).toBeInTheDocument();
  expect(row.getByText(/14 shares bought at ₩70,100/)).toBeInTheDocument();
  fireEvent.click(row.getByRole('button', { name: 'Long hold' }));
  await waitFor(() =>
    expect(posts).toEqual([
      { url: '/api/mock/positions/7/strategy', body: { strategy: 'long_hold', source: 'web' } },
    ]),
  );
  const decided = within(await screen.findByRole('listitem', { name: 'Samsung Electronics' }));
  expect(await decided.findByText('Long hold')).toBeInTheDocument();
  expect(decided.queryByRole('button', { name: 'Day trade' })).not.toBeInTheDocument();
  expect(screen.getByText('Samsung Electronics: long hold chosen')).toBeInTheDocument();
});

test('shows the server reason when the choice is refused', async () => {
  failStrategy = true;
  renderWithQuery(<MockPositions />);
  fireEvent.click(await screen.findByRole('button', { name: 'Day trade' }));
  expect(
    await screen.findByText('The strategy of this position was already chosen'),
  ).toBeInTheDocument();
});

test('lists a sold position with its fee and tax and no strategy buttons', async () => {
  positions = [
    position({
      strategy: 'day_trade',
      strategyChosenAt: '2026-11-24T01:05:00.000Z',
      strategySource: 'auto',
      closedAt: '2026-11-24T02:00:00.000Z',
      sell: { price: '70000.0000', amountKrw: 980_000, feeKrw: 147, taxKrw: 1_960 },
    }),
  ];
  renderWithQuery(<MockPositions />);
  const sold = within(await screen.findByRole('list', { name: 'Sold positions' }));
  expect(sold.getByText(/Sold at ₩70,000/)).toHaveTextContent('fee ₩147 − tax ₩1,960');
  expect(sold.queryByRole('button')).not.toBeInTheDocument();
});

/** Serves a quote and a sale on top of the reads; `sale` answers the POST. */
function serveSale(quote: () => Response, sale: () => Response) {
  const { fetch: original } = globalThis;
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init?: RequestInit) => {
      if (url === '/api/mock/quotes/1') return Promise.resolve(quote());
      if (url === '/api/mock/positions/7/sell') {
        posts.push({ url, body: init?.body });
        return Promise.resolve(sale());
      }
      return original(url, init);
    }),
  );
}
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

test.each(['undecided', 'day_trade', 'long_hold'])(
  'an open %s position sells after a confirmation with the quantity and best bid (#143)',
  async (strategy) => {
    positions = [position({ strategy })];
    const sold = position({
      strategy,
      closedAt: '2026-11-24T02:00:00.000Z',
      sell: { price: '69900.0000', amountKrw: 978_600, feeKrw: 147, taxKrw: 1_957 },
    });
    serveSale(
      () => json({ price: '70000', asks: [], bids: [{ price: '70000', quantity: '5' }] }),
      () => {
        positions = [sold];
        return json({ position: sold });
      },
    );
    renderWithQuery(<MockPositions />);
    fireEvent.click(await screen.findByRole('button', { name: 'Sell now: Samsung Electronics' }));
    const dialog = await screen.findByRole('dialog', {
      name: 'Sell 14 shares of Samsung Electronics',
    });
    expect(dialog).toHaveTextContent('The best bid is ₩70,000 now');
    expect(posts).toEqual([]);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Sell now' }));
    // The message has the price it really sold at.
    expect(
      await screen.findByText('Sold 14 shares of Samsung Electronics at ₩69,900'),
    ).toBeInTheDocument();
    expect(posts).toHaveLength(1);
    await screen.findByRole('list', { name: 'Sold positions' });
    expect(screen.queryByRole('button', { name: /Sell now/ })).toBeNull();
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Positions' })).toHaveFocus());
  },
);

test('a closed market shows its reason and opens no confirmation (#143)', async () => {
  serveSale(
    () => json({ error: 'The market is closed, so there is no order book' }, 409),
    () => json({ error: 'not expected' }, 500),
  );
  renderWithQuery(<MockPositions />);
  fireEvent.click(await screen.findByRole('button', { name: 'Sell now: Samsung Electronics' }));
  expect(
    await screen.findByText('The market is closed, so there is no order book'),
  ).toBeInTheDocument();
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(posts).toEqual([]);
});

test('a refused sale closes the dialog and shows the reason (#143)', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  serveSale(
    () => json({ price: '70000', asks: [], bids: [{ price: '70000', quantity: '5' }] }),
    () => json({ error: 'This position is already sold' }, 409),
  );
  renderWithQuery(<MockPositions />);
  fireEvent.click(await screen.findByRole('button', { name: 'Sell now: Samsung Electronics' }));
  const dialog = await screen.findByRole('dialog');
  fireEvent.click(within(dialog).getByRole('button', { name: 'Sell now' }));
  expect(await screen.findByText('This position is already sold')).toBeInTheDocument();
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
});

test('says there are no positions yet', async () => {
  positions = [];
  renderWithQuery(<MockPositions />);
  expect(await screen.findByText('No positions yet')).toBeInTheDocument();
});

test('groups the positions by strategy and shows the loading skeleton first (#39)', async () => {
  positions = [
    position({ id: 1, security: { id: 1, symbol: 'A', name: 'Alpha' }, strategy: 'long_hold' }),
    position({ id: 2, security: { id: 2, symbol: 'B', name: 'Beta' }, strategy: 'undecided' }),
    position({ id: 3, security: { id: 3, symbol: 'C', name: 'Gamma' }, strategy: 'day_trade' }),
  ];
  renderWithQuery(<MockPositions />);
  expect(await screen.findByRole('status', { name: 'Loading positions' })).toBeInTheDocument();
  await screen.findByRole('region', { name: 'Undecided' });
  const titles = screen.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent);
  expect(titles).toEqual(['Undecided (1)', 'Day trade (1)', 'Long hold (1)']);
  expect(
    within(screen.getByRole('region', { name: 'Undecided' })).getByRole('listitem', {
      name: 'Beta',
    }),
  ).toBeInTheDocument();
});

test('a failed first load offers Try again instead of saying there are no positions (#151)', async () => {
  const served = globalThis.fetch;
  let broken = true;
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init?: RequestInit) =>
      broken && url.endsWith('/positions')
        ? Promise.resolve(
            new Response(JSON.stringify({ error: 'Cannot reach the server' }), { status: 503 }),
          )
        : served(url, init),
    ),
  );
  renderWithQuery(<MockPositions />);
  expect(await findLive('alert')).toHaveTextContent('Cannot reach the server');
  expect(screen.queryByText('No positions yet')).not.toBeInTheDocument();

  broken = false;
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(screen.getByRole('heading', { name: 'Positions' })).toHaveFocus();
  expect(await screen.findByRole('listitem', { name: 'Samsung Electronics' })).toBeInTheDocument();
  expect(queryLive('alert')).toBeNull();
});

test('the rules and that the choice is final are said before a strategy is chosen (#153)', async () => {
  renderWithQuery(<MockPositions />);
  const choice = await screen.findByRole('group', { name: 'Samsung Electronics strategy' });
  expect(choice).toHaveAccessibleDescription(/Day trade sells .* at \+5% or -3% of the buy price/);
  // #144 The day counts from the choice, not from the buy.
  expect(choice).toHaveAccessibleDescription(/only on the day you choose it/);
  expect(choice).toHaveAccessibleDescription(/already past one of them, it sells within a minute/);
  expect(choice).toHaveAccessibleDescription(/only on a trading day before 15:20/);
  expect(choice).toHaveAccessibleDescription(/Long hold is kept/);
  expect(choice).toHaveAccessibleDescription(/cannot be changed later/);
});

test.each([
  ['take_profit', 46_159, '4.70', 'Net result +₩46,159 (+4.7%) · Take profit'],
  ['stop_loss', -31_500, '-3.21', 'Net result -₩31,500 (-3.21%) · Stop loss'],
  ['manual', 0, '0.00', 'Net result ₩0 (0%) · Manual sale'],
])('a sold row leads with its net result: %s (#153)', async (exitReason, krw, pct, text) => {
  positions = [
    position({
      strategy: 'day_trade',
      strategyChosenAt: '2026-11-24T01:05:00.000Z',
      closedAt: '2026-11-24T02:00:00.000Z',
      exitReason,
      netGainKrw: krw,
      netGainPct: pct,
      sell: { price: '70000.0000', amountKrw: 980_000, feeKrw: 147, taxKrw: 1_960 },
    }),
  ];
  renderWithQuery(<MockPositions />);
  expect(await screen.findByText(text)).toBeInTheDocument();
  expect(screen.getByText(/Sold at ₩70,000/)).toHaveTextContent('fee ₩147 − tax ₩1,960');
});

test('a carried-over position says it was a day trade that was not filled (#153)', async () => {
  positions = [
    position({
      strategy: 'long_hold',
      strategyChosenAt: '2026-11-24T06:20:00.000Z',
      strategySource: 'auto',
      carriedOverAt: '2026-11-24T06:20:00.000Z',
    }),
  ];
  renderWithQuery(<MockPositions />);
  expect(await screen.findByText(/A day trade that was not filled/)).toBeInTheDocument();
  expect(screen.queryByText(/\(auto\)/)).toBeNull();
});

test('after a strategy choice the focus goes to the next undecided position, then to the heading (#156)', async () => {
  const other = position({ id: 8, security: { id: 2, symbol: '000660', name: 'SK hynix' } });
  positions = [position(), other];
  const { fetch: original } = globalThis;
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init?: RequestInit) => {
      if (init?.method !== 'POST') return original(url, init);
      const id = url.includes('/7/') ? 7 : 8;
      positions = (positions as ReturnType<typeof position>[]).map((entry) =>
        entry.id === id ? { ...entry, strategy: 'long_hold' } : entry,
      );
      return Promise.resolve(new Response(JSON.stringify({ position: positions[0] })));
    }),
  );
  renderWithQuery(<MockPositions />);
  const strategies = (name: string) => screen.findByRole('group', { name: `${name} strategy` });
  const first = within(await strategies('Samsung Electronics')).getByRole('button', {
    name: 'Long hold',
  });
  first.focus();
  fireEvent.click(first);
  const next = within(await strategies('SK hynix')).getByRole('button', { name: 'Day trade' });
  await waitFor(() => expect(next).toHaveFocus());
  fireEvent.click(next);
  await waitFor(() => expect(screen.getByRole('heading', { name: 'Positions' })).toHaveFocus());
});
