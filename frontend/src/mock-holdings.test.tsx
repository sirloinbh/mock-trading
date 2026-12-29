import { act, fireEvent, screen, within } from '@testing-library/react';
import { beforeEach, expect, test, vi } from 'vitest';

import { MockHoldings } from './mock-holdings';
import { mockKey } from './mock-query';
import { findLive } from './test/live';
import { renderWithQuery, testQueryClient } from './test/query';

const samsung = {
  security: {
    id: 1,
    symbol: '005930',
    name: 'Samsung Electronics',
    currency: 'KRW',
    active: false,
  },
  quantity: '10.00000000',
  price: '80000.0000',
  priceDate: '2026-11-09',
  priceStale: false,
  fxRate: null,
  fxDate: null,
  costKrw: 706_000,
  valueKrw: 800_000,
  profitKrw: 94_000,
  returnPct: '13.31',
};
const apple = {
  security: { id: 2, symbol: 'AAPL', name: 'Apple Inc', currency: 'USD', active: true },
  quantity: '2.00000000',
  price: '231.5000',
  priceDate: '2026-11-02',
  priceStale: true,
  fxRate: '1400.0000',
  fxDate: '2026-11-09',
  costKrw: 641_024,
  valueKrw: 630_000,
  profitKrw: -11_024,
  returnPct: '-1.72',
};

let answer: { status: number; body: unknown };
let urls: string[];

beforeEach(() => {
  urls = [];
  answer = {
    status: 200,
    body: {
      summary: {
        initialCashKrw: 10_000_000,
        cashKrw: 8_652_976,
        costKrw: 1_347_024,
        valueKrw: 1_430_000,
        totalKrw: 10_082_976,
        profitKrw: 82_976,
        returnPct: '0.83',
      },
      holdings: [samsung, apple],
    },
  };
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) => {
      urls.push(url);
      return Promise.resolve(new Response(JSON.stringify(answer.body), { status: answer.status }));
    }),
  );
});

const term = (scope: HTMLElement, label: string) =>
  within(scope).getByText(label, { selector: 'dt' }).nextElementSibling;

test('shows the total, profit and return of the account and each holding as the server sent them', async () => {
  renderWithQuery(<MockHoldings accountId={7} />);
  const table = await screen.findByRole('table', { name: 'Holdings' });
  expect(urls).toEqual(['/api/mock/accounts/7/holdings']);

  const section = screen.getByRole('region', { name: 'Holdings and returns' }).querySelector('dl')!;
  expect(term(section, 'Total assets')).toHaveTextContent('₩10,082,976');
  expect(term(section, 'Valuation')).toHaveTextContent('₩1,430,000');
  expect(term(section, 'Account gain/loss')).toHaveTextContent('+₩82,976');
  expect(term(section, 'Return')).toHaveTextContent('+0.83%');

  const [, first, second] = within(table).getAllByRole('row');
  const cells = (row: HTMLElement) =>
    within(row)
      .getAllByRole('cell')
      .map((cell) => cell.textContent);
  // An inactive security keeps its last close and is marked.
  expect(within(first!).getByRole('rowheader')).toHaveTextContent(
    'Samsung Electronics005930Trading halted',
  );
  expect(cells(first!)).toEqual([
    '10 shares',
    'Nov 9 close ₩80,000',
    '₩800,000',
    '₩706,000',
    '+₩94,000',
    '+13.31%',
    'Order',
  ]);

  expect(within(second!).getByRole('rowheader')).not.toHaveTextContent('Trading halted');
  expect(cells(second!)).toEqual([
    '2 shares',
    'Delayed · Nov 2 close $231.5 · rate ₩1,400 (Nov 9)',
    '₩630,000',
    '₩641,024',
    '-₩11,024',
    '-1.72%',
    'Order',
  ]);
});

test('a holding valued at its own fill price says fill, not close (#147)', async () => {
  const body = answer.body as { holdings: unknown[] };
  body.holdings = [
    { ...samsung, price: '70100.0000', priceDate: '2026-11-24', priceSource: 'fill' },
  ];
  renderWithQuery(<MockHoldings accountId={7} />);
  const table = await screen.findByRole('table', { name: 'Holdings' });
  expect(within(table).getByText('Nov 24 fill ₩70,100')).toBeInTheDocument();
});

test('the table sorts by return, and the sort is announced on the header (#39)', async () => {
  renderWithQuery(<MockHoldings accountId={7} />);
  const table = await screen.findByRole('table', { name: 'Holdings' });
  const names = () =>
    within(table)
      .getAllByRole('rowheader')
      .map((header) => header.textContent?.slice(0, 5));
  expect(names()).toEqual(['Samsu', 'Apple']);
  fireEvent.click(within(table).getByRole('button', { name: 'Return' }));
  expect(within(table).getByRole('columnheader', { name: 'Return' })).toHaveAttribute(
    'aria-sort',
    'ascending',
  );
  expect(names()).toEqual(['Apple', 'Samsu']);
  fireEvent.click(within(table).getByRole('button', { name: 'Return' }));
  expect(names()).toEqual(['Samsu', 'Apple']);
});

test('on a phone each holding is also a card with the same values (#39)', async () => {
  renderWithQuery(<MockHoldings accountId={7} />);
  const cards = await screen.findByRole('list', { name: 'Holdings' });
  const [first] = within(cards).getAllByRole('listitem');
  expect(first).toHaveTextContent('Samsung Electronics');
  expect(first).toHaveTextContent('+13.31%');
});

test('while loading it shows skeletons', () => {
  renderWithQuery(<MockHoldings accountId={7} />);
  expect(screen.getByRole('status', { name: 'Loading holdings' })).toBeInTheDocument();
});

test('without holdings it says so; the return of an untouched account is 0%', async () => {
  answer = {
    status: 200,
    body: {
      summary: {
        initialCashKrw: 10_000_000,
        cashKrw: 10_000_000,
        costKrw: 0,
        valueKrw: 0,
        totalKrw: 10_000_000,
        profitKrw: 0,
        returnPct: '0.00',
      },
      holdings: [],
    },
  };
  renderWithQuery(<MockHoldings accountId={7} />);
  expect(await screen.findByText('No holdings')).toBeInTheDocument();
  expect(screen.getByText('Find a security below and place a mock order.')).toBeInTheDocument();
  const section = screen.getByRole('region', { name: 'Holdings and returns' }).querySelector('dl')!;
  expect(term(section, 'Return')).toHaveTextContent('0%');
  expect(term(section, 'Account gain/loss')).toHaveTextContent('₩0');
});

// An order (or a reset) elsewhere on the page reloads every mock read (#213).
const mockChanged = () => act(() => testQueryClient().invalidateQueries({ queryKey: mockKey }));

test('an order on the page or another account reloads; a failure shows the reason', async () => {
  const { rerender } = renderWithQuery(<MockHoldings accountId={7} />);
  await screen.findByRole('table', { name: 'Holdings' });
  await mockChanged();
  rerender(<MockHoldings accountId={8} />);
  await vi.waitFor(() =>
    expect(urls).toEqual([
      '/api/mock/accounts/7/holdings',
      '/api/mock/accounts/7/holdings',
      '/api/mock/accounts/8/holdings',
    ]),
  );

  answer = { status: 500, body: { error: 'A server error occurred' } };
  rerender(<MockHoldings accountId={9} />);
  expect(await findLive('alert')).toHaveTextContent('A server error occurred');
  // Values of the earlier account are not shown for the new one.
  expect(screen.queryByRole('table')).toBeNull();
});

test('a holding opens the order form, so a suspended security found by no search can be sold', async () => {
  const preview = {
    security: { id: 1, symbol: '005930', name: 'Samsung Electronics', currency: 'KRW' },
    price: '80000.0000',
    priceDate: '2026-11-09',
    priceStale: false,
    fxRate: null,
    fxDate: null,
    amountKrw: 800_000,
    feeKrw: 0,
    cashKrw: 8_652_976,
    cashAfterKrw: 9_452_976,
    heldQuantity: '10.00000000',
    problem: null,
  };
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init: RequestInit = {}) => {
      urls.push(`${init.method ?? 'GET'} ${url}`);
      const reply = (body: unknown, status = 200) =>
        Promise.resolve(new Response(JSON.stringify(body), { status }));
      if (url === '/api/mock/accounts') return reply({ account: { id: 7 }, closedAccounts: [] });
      if (url.includes('/preview')) return reply(preview);
      if (init.method === 'POST') {
        return reply({ order: { priceDate: '2026-11-09' }, cashKrw: 9_452_976 }, 201);
      }
      return reply(answer.body);
    }),
  );
  renderWithQuery(<MockHoldings accountId={7} />);
  const [button] = await screen.findAllByRole('button', { name: 'Samsung Electronics order' });
  fireEvent.click(button!);
  expect(await screen.findByRole('dialog', { name: 'Samsung Electronics order' })).toBeVisible();

  fireEvent.click(screen.getByRole('radio', { name: 'Sell' }));
  fireEvent.change(screen.getByLabelText('Quantity (shares)'), { target: { value: '10' } });
  fireEvent.click(screen.getByRole('button', { name: 'Review order' }));
  const dialog = await screen.findByRole('dialog', {
    name: 'Sell 10 shares of Samsung Electronics',
  });
  expect(dialog).toHaveTextContent('Selling 10 of the 10 shares held');
  expect(urls).toContain(
    'GET /api/mock/accounts/7/orders/preview?securityId=1&side=sell&quantity=10',
  );

  // The order reloads the holdings; the holding is gone, and with it its form, so the result is said here.
  answer = {
    status: 200,
    body: { ...(answer.body as object), holdings: [apple] },
  };
  fireEvent.click(within(dialog).getByRole('button', { name: 'Sell' }));
  expect(await screen.findByText('Sold all your Samsung Electronics')).toHaveAttribute(
    'role',
    'status',
  );
  expect(screen.queryByLabelText('Quantity (shares)')).toBeNull();
  expect(screen.queryByRole('dialog', { name: 'Samsung Electronics order' })).toBeNull();
  expect(within(screen.getByRole('table', { name: 'Holdings' })).getAllByRole('row')).toHaveLength(
    2,
  );
  // The form had the focus, and it is gone: the focus moves to the section heading, not to the page body.
  expect(screen.getByRole('heading', { name: 'Holdings and returns' })).toHaveFocus();
});
