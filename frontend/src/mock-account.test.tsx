import { act, fireEvent, screen, within } from '@testing-library/react';
import { beforeEach, expect, test, vi } from 'vitest';

import { MockAccount } from './mock-account';
import { mockKey } from './mock-query';
import { MockRecords } from './mock-records';
import { findLive, queryLive } from './test/live';
import { renderWithQuery, testQueryClient } from './test/query';
import { unexpectedRequest } from './test/unexpected';

type Account = {
  id: number;
  initialCashKrw: number;
  cashKrw: number;
  createdAt: string;
  closedAt: string | null;
};

let open: Account | null;
let closed: Account[];
let requests: { method: string; url: string; body: unknown }[];
// The account that holds one share of Samsung Electronics (#53), if any.
let heldBy: number | undefined;
// Whether the account has an open position, which the server refuses to reset (#154).
let holdsPosition: boolean;
// When set, the next POST answers with this error instead.
let failNext: { status: number; error: string } | undefined;

const json = (body: unknown, status = 200) =>
  Promise.resolve(new Response(JSON.stringify(body), { status }));

const account = (id: number, amount: number): Account => ({
  id,
  initialCashKrw: amount,
  cashKrw: amount,
  createdAt: '2026-11-05T01:00:00.000Z',
  closedAt: null,
});

function fakeApi() {
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init: RequestInit = {}) => {
      const method = init.method ?? 'GET';
      const body = init.body
        ? (JSON.parse(init.body as string) as { initialCashKrw: number })
        : undefined;
      requests.push({ method, url, body });
      // An account's own pages (holdings, history, returns) and its reset. The tests change `open` to stand for
      // the server moving on, so any account id is accepted here; the method and the path are not.
      const [, page] = /^\/api\/mock\/accounts\/\d+\/(\w+)$/.exec(url.split('?')[0]!) ?? [];
      // #293 The trade journal reads the same orders.
      if (method === 'GET' && /^\/api\/mock\/accounts\/\d+\/orders\/journal$/.test(url)) {
        return json({ entries: [], hasMore: false });
      }
      if (method === 'GET' && page === 'holdings') {
        const cash = open?.cashKrw ?? 0;
        return json({
          summary: {
            initialCashKrw: open?.initialCashKrw ?? 0,
            cashKrw: cash,
            costKrw: 0,
            valueKrw: 0,
            totalKrw: cash,
            profitKrw: 0,
            returnPct: '0.00',
          },
          holdings:
            open && open.id === heldBy
              ? [
                  {
                    security: {
                      id: 1,
                      symbol: '005930',
                      name: 'Samsung Electronics',
                      currency: 'KRW',
                      active: true,
                    },
                    quantity: '1.00000000',
                    price: '70600.0000',
                    priceDate: '2026-11-06',
                    priceStale: false,
                    fxRate: null,
                    fxDate: null,
                    costKrw: 70_600,
                    valueKrw: 70_600,
                    profitKrw: 0,
                    returnPct: '0.00',
                  },
                ]
              : [],
        });
      }
      if (method === 'GET' && url === '/api/mock/quotes/1') {
        return json({
          securityId: 1,
          price: '70600',
          asks: [{ price: '70700', quantity: '100' }],
          bids: [{ price: '70600', quantity: '100' }],
          readAt: '2026-11-06T01:00:00.000Z',
        });
      }
      if (method === 'GET' && page === 'positions') {
        return json({
          positions: [{ closedAt: holdsPosition ? null : '2026-11-06T02:00:00.000Z' }],
        });
      }
      if (method === 'GET' && page === 'orders') {
        return json({ orders: [], hasMore: false, securities: [] });
      }
      if (method === 'GET' && page === 'snapshots') {
        return json({ startDate: '2026-11-05', initialCashKrw: 10_000_000, snapshots: [] });
      }
      if (method === 'GET' && page?.startsWith('return')) {
        return json({
          account: {
            startDate: null,
            endDate: null,
            startValueKrw: null,
            endValueKrw: null,
            netCashFlowKrw: 0,
            days: 0,
            returnPct: null,
          },
        });
      }
      if (method === 'GET' && url === '/api/mock/accounts') {
        return json({ account: open, closedAccounts: closed });
      }
      const reset = method === 'POST' && page === 'reset';
      if (!reset && !(method === 'POST' && url === '/api/mock/accounts')) {
        // Any other request fails the test (#183).
        return unexpectedRequest(method, url);
      }
      if (failNext) {
        const { status, error } = failNext;
        failNext = undefined;
        return json({ error }, status);
      }
      if (reset && open) {
        closed = [{ ...open, closedAt: '2026-11-05T02:00:00.000Z' }, ...closed];
      }
      open = account(open ? open.id + 1 : 1, body!.initialCashKrw);
      return json({ account: open }, reset ? 200 : 201);
    }),
  );
}

const posts = () => requests.filter((request) => request.method === 'POST');

beforeEach(() => {
  open = null;
  closed = [];
  requests = [];
  failNext = undefined;
  heldBy = undefined;
  holdsPosition = false;
  fakeApi();
});

/** Waits until one of the status regions (notice or spinner) shows the text. */
async function expectStatus(text: string) {
  await vi.waitFor(() =>
    expect(screen.getAllByRole('status').some((el) => el.textContent?.includes(text))).toBe(true),
  );
}

test('without an account the form suggests ₩10,000,000 and creates it', async () => {
  renderWithQuery(<MockAccount />);
  const amount = await screen.findByLabelText('Starting amount (KRW)');
  expect(amount).toHaveValue('10,000,000');

  fireEvent.click(screen.getByRole('button', { name: 'Create account' }));

  const title = await screen.findByRole('heading', { level: 2, name: 'Mock trading account' });
  expect(posts()).toEqual([
    { method: 'POST', url: '/api/mock/accounts', body: { initialCashKrw: 10_000_000 } },
  ]);
  await vi.waitFor(() => expect(title).toHaveFocus());
  // A loading spinner can also be a status while the account reloads, so find the notice by its text.
  await expectStatus('Mock trading account created with ₩10,000,000');
  const balance = screen.getByText('Cash balance').parentElement!;
  expect(balance).toHaveTextContent('₩10,000,000');
});

test('a custom starting amount is sent as a won integer', async () => {
  renderWithQuery(<MockAccount />);
  fireEvent.change(await screen.findByLabelText('Starting amount (KRW)'), {
    target: { value: '50000000' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Create account' }));
  await screen.findByRole('heading', { level: 2, name: 'Mock trading account' });
  expect(posts()[0]!.body).toEqual({ initialCashKrw: 50_000_000 });
});

test.each([
  { value: '9,999', message: 'The starting amount must be at least ₩10,000' },
  { value: '10,000,000,001', message: 'Enter a starting amount of ₩10 billion or less' },
  { value: '1,2,3', message: 'Enter the starting amount as a whole number of won' },
  { value: '10000.5', message: 'Enter the starting amount as a whole number of won' },
])('a starting amount of $value is refused before sending', async ({ value, message }) => {
  renderWithQuery(<MockAccount />);
  const amount = await screen.findByLabelText('Starting amount (KRW)');
  fireEvent.change(amount, { target: { value } });
  fireEvent.click(screen.getByRole('button', { name: 'Create account' }));
  expect(await findLive('alert')).toHaveTextContent(message);
  expect(amount).toHaveAttribute('aria-invalid', 'true');
  expect(posts()).toEqual([]);
});

test('a 409 from another tab shows the error and the account the server has', async () => {
  renderWithQuery(<MockAccount />);
  await screen.findByLabelText('Starting amount (KRW)');
  failNext = { status: 409, error: 'A mock trading account already exists' };
  open = account(7, 20_000_000);
  const submit = screen.getByRole('button', { name: 'Create account' });
  submit.focus();
  fireEvent.click(submit);
  expect(await findLive('alert')).toHaveTextContent('A mock trading account already exists');
  const title = await screen.findByRole('heading', { level: 2, name: 'Mock trading account' });
  // The create button went away with the form; focus is not left on the page body.
  await vi.waitFor(() => expect(title).toHaveFocus());
});

test('an account that is gone (404) closes the dialog and focuses the create form', async () => {
  open = account(1, 10_000_000);
  renderWithQuery(<MockAccount />);
  fireEvent.click(await screen.findByRole('button', { name: 'Reset' }));
  const dialog = await screen.findByRole('dialog');
  failNext = { status: 404, error: 'Mock trading account not found' };
  open = null;
  fireEvent.click(within(dialog).getByRole('button', { name: 'Reset' }));
  expect(await findLive('alert')).toHaveTextContent('Mock trading account not found');
  const amount = await screen.findByLabelText('Starting amount (KRW)');
  await vi.waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  await vi.waitFor(() => expect(amount).toHaveFocus());
});

test('reset asks first, then keeps the old account and starts again', async () => {
  open = { ...account(1, 10_000_000), cashKrw: 4_000_000 };
  renderWithQuery(
    <>
      <MockAccount />
      <MockRecords />
    </>,
  );
  const amount = await screen.findByLabelText('New starting amount (KRW)');
  expect(amount).toHaveValue('10,000,000');
  fireEvent.change(amount, { target: { value: '30,000,000' } });

  const trigger = screen.getByRole('button', { name: 'Reset' });
  fireEvent.click(trigger);
  const dialog = await screen.findByRole('dialog', { name: 'Reset the mock trading account?' });
  expect(dialog).toHaveTextContent('cash ₩4,000,000');
  expect(dialog).toHaveTextContent('The new account starts with ₩30,000,000');
  expect(posts()).toEqual([]);

  fireEvent.click(within(dialog).getByRole('button', { name: 'Reset' }));

  await vi.waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(posts()).toEqual([
    { method: 'POST', url: '/api/mock/accounts/1/reset', body: { initialCashKrw: 30_000_000 } },
  ]);
  await expectStatus('Account reset. Starting over with ₩30,000,000');
  expect(screen.getByText('Cash balance').parentElement!).toHaveTextContent('₩30,000,000');
  const history = screen.getByRole('list', { name: 'Previous accounts' });
  expect(history).toHaveTextContent('Started with ₩10,000,000 · last cash ₩4,000,000');
  await vi.waitFor(() => expect(trigger).toHaveFocus());
});

test('cancelling the reset sends nothing', async () => {
  open = account(1, 10_000_000);
  renderWithQuery(<MockAccount />);
  fireEvent.click(await screen.findByRole('button', { name: 'Reset' }));
  const dialog = await screen.findByRole('dialog');
  fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
  await vi.waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(posts()).toEqual([]);
});

test('an invalid reset amount is refused without opening the dialog', async () => {
  open = account(1, 10_000_000);
  renderWithQuery(<MockAccount />);
  const amount = await screen.findByLabelText('New starting amount (KRW)');
  fireEvent.change(amount, { target: { value: '0' } });
  fireEvent.click(screen.getByRole('button', { name: 'Reset' }));
  expect(await findLive('alert')).toHaveTextContent('The starting amount must be at least ₩10,000');
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(amount).toHaveAttribute('aria-invalid', 'true');
});

test('an account already reset elsewhere closes the dialog and shows the new account', async () => {
  open = account(1, 10_000_000);
  renderWithQuery(<MockAccount />);
  fireEvent.click(await screen.findByRole('button', { name: 'Reset' }));
  const dialog = await screen.findByRole('dialog');
  failNext = {
    status: 409,
    error: 'This account was already reset. Refresh the page and try again',
  };
  open = { ...account(2, 20_000_000), cashKrw: 20_000_000 };
  fireEvent.click(within(dialog).getByRole('button', { name: 'Reset' }));
  expect(await findLive('alert')).toHaveTextContent('This account was already reset');
  await vi.waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(screen.getByText('Cash balance').parentElement!).toHaveTextContent('₩20,000,000');
  expect(posts()).toHaveLength(1);
});

test('a failed load is shown as an error instead of the form', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(() => json({ error: 'A server error occurred' }, 500)),
  );
  renderWithQuery(<MockAccount />);
  expect(await findLive('alert')).toHaveTextContent('A server error occurred');
  expect(screen.queryByRole('button', { name: 'Create account' })).not.toBeInTheDocument();
});

// An order (or a reset) elsewhere on the page reloads every mock read (#213).
const mockChanged = () => act(() => testQueryClient().invalidateQueries({ queryKey: mockKey }));

test('an order elsewhere on the page reloads the cash', async () => {
  open = account(1, 10_000_000);
  renderWithQuery(<MockAccount />);
  await screen.findByText(/No holdings/);
  // Cash and the initial amount in the account card, and the total of the holdings summary.
  expect(screen.getAllByText('₩10,000,000')).toHaveLength(3);
  open = { ...open, cashKrw: 9_294_000 };
  await mockChanged();
  // The cash and the total both follow the order.
  await vi.waitFor(() => expect(screen.getAllByText('₩9,294,000')).toHaveLength(2));
  const gets = (path: string) => requests.filter((request) => request.url === path);
  expect(gets('/api/mock/accounts')).toHaveLength(2);
  expect(gets('/api/mock/accounts/1/holdings')).toHaveLength(2);
});

test('a holding order form left open does not carry over to the account after a reset', async () => {
  open = account(1, 10_000_000);
  heldBy = 1;
  renderWithQuery(<MockAccount />);
  // #39 The holding's order form is in a modal, which hides the page behind it from the accessibility tree; the
  // reset is pressed anyway, as a reset from another tab would arrive while the form is open.
  const [orderButton] = await screen.findAllByRole('button', { name: 'Samsung Electronics order' });
  fireEvent.click(orderButton!);
  expect(
    await screen.findByRole('form', { name: 'Samsung Electronics mock order' }),
  ).toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: 'Reset', hidden: true }));
  const dialog = await screen.findByRole('dialog', { name: /Reset/ });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Reset' }));
  expect(await screen.findByText(/Account reset/)).toBeInTheDocument();
  await screen.findByText(/No holdings/);
  // The new account never held Samsung Electronics, so nothing says it was sold.
  expect(screen.queryByText(/Sold all your/)).toBeNull();
  expect(screen.queryByRole('form', { name: 'Samsung Electronics mock order' })).toBeNull();
});

test('a typed reset amount survives a reload after an order; a new account fills in its own (#197)', async () => {
  open = account(1, 10_000_000);
  renderWithQuery(<MockAccount />);
  const amount = await screen.findByLabelText('New starting amount (KRW)');
  fireEvent.change(amount, { target: { value: '25,000,000' } });

  open = { ...open, cashKrw: 9_294_000 };
  await mockChanged();
  await vi.waitFor(() => expect(screen.getAllByText('₩9,294,000')).toHaveLength(2));
  expect(screen.getByLabelText('New starting amount (KRW)')).toHaveValue('25,000,000');

  // Another account (opened in another tab, here) brings its own starting amount.
  open = account(2, 50_000_000);
  await mockChanged();
  await vi.waitFor(() =>
    expect(screen.getByLabelText('New starting amount (KRW)')).toHaveValue('50,000,000'),
  );
});

/** After the next change is saved, the reload of `path` fails once (#265). */
function failReloadAfterSave(path: string) {
  const api = vi.mocked(fetch).getMockImplementation()!;
  let saved = false;
  vi.mocked(fetch).mockImplementation((url: string | URL | Request, init?: RequestInit) => {
    const method = init?.method ?? 'GET';
    if (method !== 'GET') saved = true;
    else if (saved && String(url) === path) {
      saved = false;
      return Promise.reject(new TypeError('offline'));
    }
    return api(url, init);
  });
}

test('a created account whose reload fails is a note, not an error (#265)', async () => {
  renderWithQuery(<MockAccount />);
  await screen.findByLabelText('Starting amount (KRW)');
  failReloadAfterSave('/api/mock/accounts');
  fireEvent.click(screen.getByRole('button', { name: 'Create account' }));
  await expectStatus(
    'Mock trading account created with ₩10,000,000. The account could not be reloaded; reload the page to see it',
  );
  expect(queryLive('alert')).toBeNull();
});

test('a refused reset says why next to the Reset button (#154)', async () => {
  open = account(1, 10_000_000);
  renderWithQuery(<MockAccount />);
  const trigger = await screen.findByRole('button', { name: 'Reset' });
  fireEvent.click(trigger);
  const dialog = await screen.findByRole('dialog');
  // The position was opened after this page loaded, so Reset was still offered.
  failNext = { status: 409, error: 'Sell the open position before resetting this account' };
  holdsPosition = true;
  fireEvent.click(within(dialog).getByRole('button', { name: 'Reset' }));
  await vi.waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  const section = within(screen.getByRole('region', { name: 'Start over' }));
  expect(section.getByRole('alert')).toHaveTextContent('Sell the open position before resetting');
  expect(trigger).toHaveAccessibleDescription(/Sell the open position before resetting/);
  await vi.waitFor(() => expect(trigger).toHaveAttribute('aria-disabled', 'true'));
});

test('Reset is off with the reason while a position is open (#154)', async () => {
  open = account(1, 10_000_000);
  holdsPosition = true;
  renderWithQuery(<MockAccount />);
  const trigger = await screen.findByRole('button', { name: 'Reset' });
  expect(await screen.findByText('Sell the open position before starting over.')).toBeVisible();
  expect(trigger).toHaveAttribute('aria-disabled', 'true');
  expect(trigger).toHaveAccessibleDescription(/Sell the open position before starting over/);
  fireEvent.click(trigger);
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(posts()).toEqual([]);
});

test('an invalid reset amount says so next to the field (#154)', async () => {
  open = account(1, 10_000_000);
  renderWithQuery(<MockAccount />);
  const amount = await screen.findByLabelText('New starting amount (KRW)');
  fireEvent.change(amount, { target: { value: '0' } });
  fireEvent.click(screen.getByRole('button', { name: 'Reset' }));
  const section = within(screen.getByRole('region', { name: 'Start over' }));
  expect(section.getByRole('alert')).toHaveTextContent('must be at least ₩10,000');
  expect(amount).toHaveAccessibleDescription(/must be at least ₩10,000/);
});
