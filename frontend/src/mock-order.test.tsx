import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, expect, test, vi } from 'vitest';

import { MockOrder } from './mock-order';
import { mockKeys } from './mock-query';
import { findLive } from './test/live';
import { renderWithQuery, testQueryClient } from './test/query';

const krwPreview = {
  security: { id: 1, symbol: '005930', name: 'Samsung Electronics', currency: 'KRW' },
  price: '70600.0000',
  priceDate: '2026-11-06',
  priceStale: false,
  fxRate: null,
  fxDate: null,
  amountKrw: 706_000,
  feeKrw: 0,
  cashKrw: 10_000_000,
  cashAfterKrw: 9_294_000,
  heldQuantity: '0',
  problem: null,
};

type Request = { method: string; url: string; body: Record<string, unknown> | undefined };
let requests: Request[];
let account: { id: number } | null;
let preview: Record<string, unknown>;
// Answers for the next POSTs, in order; 'offline' means the request never reached the server.
let postAnswers: ({ status: number; body: unknown } | 'offline')[];

const json = (body: unknown, status = 200) =>
  Promise.resolve(new Response(JSON.stringify(body), { status }));

beforeEach(() => {
  requests = [];
  account = { id: 7 };
  preview = krwPreview;
  postAnswers = [];
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init: RequestInit = {}) => {
      const method = init.method ?? 'GET';
      const body = init.body
        ? (JSON.parse(init.body as string) as Record<string, unknown>)
        : undefined;
      requests.push({ method, url, body });
      if (url === '/api/mock/accounts') return json({ account, closedAccounts: [] });
      if (url.includes('/preview')) return json(preview);
      const answer = postAnswers.shift() ?? {
        status: 201,
        body: { order: { priceDate: '2026-11-06' }, cashKrw: 9_294_000 },
      };
      if (answer === 'offline') return Promise.reject(new TypeError('fetch failed'));
      return json(answer.body, answer.status);
    }),
  );
});

const posts = () => requests.filter((request) => request.method === 'POST');

const orderFor = (quantity: string) => {
  fireEvent.change(screen.getByLabelText('Quantity (shares)'), { target: { value: quantity } });
  fireEvent.click(screen.getByRole('button', { name: 'Review order' }));
};

// The account another card read before the order: an order makes it (and every mock read) load again (#213).
const otherRead = () => {
  testQueryClient().setQueryData(mockKeys.accounts(), { account: null, closedAccounts: [] });
  return () => testQueryClient().getQueryState(mockKeys.accounts())?.isInvalidated;
};

test('a buy shows which close it fills at, then fills once and reports the new cash', async () => {
  const reloaded = otherRead();
  renderWithQuery(<MockOrder securityId={1} title="Samsung Electronics" />);
  orderFor('10');

  const dialog = await screen.findByRole('dialog', {
    name: 'Buy 10 shares of Samsung Electronics',
  });
  expect(dialog).toHaveTextContent('Fills at the Nov 6 close of ₩70,600');
  expect(dialog).toHaveTextContent('Fill amount ₩706,000 · fee ₩0');
  expect(dialog).toHaveTextContent('Cash after order ₩9,294,000');
  expect(requests[1]!.url).toBe(
    '/api/mock/accounts/7/orders/preview?securityId=1&side=buy&quantity=10',
  );

  fireEvent.click(within(dialog).getByRole('button', { name: 'Buy' }));
  expect(
    await screen.findByText(
      'Bought 10 shares of Samsung Electronics at the Nov 6 close. Cash ₩9,294,000',
    ),
  ).toHaveAttribute('role', 'status');
  expect(posts()).toHaveLength(1);
  const { requestKey, ...rest } = posts()[0]!.body!;
  expect(rest).toEqual({
    securityId: 1,
    side: 'buy',
    quantity: '10',
    expectedPrice: '70600.0000',
    expectedPriceDate: '2026-11-06',
    expectedFxRate: null,
  });
  expect(requestKey).toMatch(/^[0-9a-f-]{36}$/);
  expect(reloaded()).toBe(true);
  expect(screen.getByLabelText('Quantity (shares)')).toHaveValue('');
});

test('a note typed with the order is sent trimmed and cleared after the fill (#293)', async () => {
  otherRead();
  renderWithQuery(<MockOrder securityId={1} title="Samsung Electronics" />);
  fireEvent.change(screen.getByLabelText('Why this order (optional)'), {
    target: { value: '  Earnings look strong ' },
  });
  orderFor('10');
  const dialog = await screen.findByRole('dialog', {
    name: 'Buy 10 shares of Samsung Electronics',
  });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Buy' }));
  await screen.findByText(/Bought 10 shares/);
  expect(posts()[0]!.body).toMatchObject({ note: 'Earnings look strong' });
  expect(screen.getByLabelText('Why this order (optional)')).toHaveValue('');
});

test('a US sale shows the rate and a delayed close, and sends side sell', async () => {
  preview = {
    ...krwPreview,
    security: { id: 2, symbol: 'AAPL', name: 'Apple Inc', currency: 'USD' },
    price: '231.5000',
    priceStale: true,
    fxRate: '1384.5000',
    fxDate: '2026-11-06',
    amountKrw: 961_535,
    cashAfterKrw: 10_961_535,
    heldQuantity: '3.00000000',
  };
  renderWithQuery(<MockOrder securityId={2} title="Apple Inc" />);
  fireEvent.click(screen.getByRole('radio', { name: 'Sell' }));
  expect(screen.getByRole('radio', { name: 'Sell' })).toBeChecked();
  orderFor('3');
  const dialog = await screen.findByRole('dialog', { name: 'Sell 3 shares of Apple Inc' });
  expect(dialog).toHaveTextContent('Fills at the Nov 6 close of $231.5 (delayed quote)');
  expect(dialog).toHaveTextContent('Converted to won at ₩1,384.5 per dollar (Nov 6 base rate)');
  expect(dialog).toHaveTextContent('Selling 3 of the 3 shares held');
  fireEvent.click(within(dialog).getByRole('button', { name: 'Sell' }));
  await screen.findByText(/(Bought|Sold) \d+ shares/);
  expect(posts()[0]!.body?.['side']).toBe('sell');
});

test('a bad quantity, no account and a refused preview never reach the order', async () => {
  renderWithQuery(<MockOrder securityId={1} title="Samsung Electronics" />);
  orderFor('1.5');
  expect(await findLive('alert')).toHaveTextContent(
    'Enter the quantity as a whole number of shares',
  );
  expect(screen.getByLabelText('Quantity (shares)')).toHaveAttribute('aria-invalid', 'true');
  expect(requests).toHaveLength(0);

  account = null;
  orderFor('1');
  expect(await screen.findByText('Create a mock trading account first')).toBeInTheDocument();

  account = { id: 7 };
  preview = { ...krwPreview, problem: 'Not enough cash', cashAfterKrw: null };
  orderFor('1000');
  expect(await screen.findByText('Not enough cash')).toBeInTheDocument();
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(posts()).toHaveLength(0);
});

test('a lost connection keeps the request key for the retry; a refusal starts a new one', async () => {
  postAnswers = ['offline'];
  const reloaded = otherRead();
  renderWithQuery(<MockOrder securityId={1} title="Samsung Electronics" />);
  orderFor('10');
  let dialog = await screen.findByRole('dialog');
  fireEvent.click(within(dialog).getByRole('button', { name: 'Buy' }));
  expect(
    await screen.findByText(
      'Cannot reach the server. The order may have been filled, so check your account cash',
    ),
  ).toBeInTheDocument();
  // The account card is reloaded in case the order filled.
  expect(reloaded()).toBe(true);

  // Closed and confirmed again: the same order goes with the same key, so it cannot fill twice.
  fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
  postAnswers = [{ status: 409, body: { error: 'Not enough cash' } }];
  orderFor('10');
  dialog = await screen.findByRole('dialog');
  fireEvent.click(within(dialog).getByRole('button', { name: 'Buy' }));
  expect(await screen.findByText('Not enough cash')).toBeInTheDocument();
  expect(posts()[1]!.body?.['requestKey']).toBe(posts()[0]!.body?.['requestKey']);
  // A refusal closes the dialog so the reason is visible.
  await vi.waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

  orderFor('10');
  dialog = await screen.findByRole('dialog');
  fireEvent.click(within(dialog).getByRole('button', { name: 'Buy' }));
  await screen.findByText(/(Bought|Sold) \d+ shares/);
  expect(posts()[2]!.body?.['requestKey']).not.toBe(posts()[0]!.body?.['requestKey']);
});

test('a 5xx after sending (e.g. a proxy timeout) is treated like a lost connection', async () => {
  postAnswers = [{ status: 502, body: {} }];
  const reloaded = otherRead();
  renderWithQuery(<MockOrder securityId={1} title="Samsung Electronics" />);
  orderFor('10');
  let dialog = await screen.findByRole('dialog');
  fireEvent.click(within(dialog).getByRole('button', { name: 'Buy' }));
  expect(
    await screen.findByText(/The order may have been filled, so check your account cash/),
  ).toBeInTheDocument();
  expect(reloaded()).toBe(true);
  // The retry goes with the same key.
  fireEvent.click(within(dialog).getByRole('button', { name: 'Buy' }));
  await screen.findByText(/Bought \d+ shares/);
  expect(posts()[1]!.body?.['requestKey']).toBe(posts()[0]!.body?.['requestKey']);
  dialog = screen.queryByRole('dialog') as HTMLElement;
  expect(dialog).toBeNull();
});

test('a preview missing any value the order uses is never confirmed (#197)', async () => {
  renderWithQuery(<MockOrder securityId={1} title="Samsung Electronics" />);
  for (const missing of ['priceDate', 'feeKrw', 'cashAfterKrw', 'price', 'amountKrw']) {
    preview = { ...krwPreview, [missing]: null };
    orderFor('1');
    expect(await findLive('alert')).toHaveTextContent('Cannot place the order');
    expect(screen.queryByRole('dialog')).toBeNull();
  }
  // A US preview without a rate is not fillable either.
  preview = {
    ...krwPreview,
    security: { id: 2, symbol: 'AAPL', name: 'Apple Inc', currency: 'USD' },
    price: '231.5000',
  };
  orderFor('1');
  expect(await findLive('alert')).toHaveTextContent('Cannot place the order');
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(posts()).toHaveLength(0);
});

test('on plain HTTP (no crypto.randomUUID) the order key still comes from crypto.getRandomValues (#197)', async () => {
  const { getRandomValues } = crypto;
  vi.stubGlobal('crypto', { getRandomValues: getRandomValues.bind(crypto) });
  renderWithQuery(<MockOrder securityId={1} title="Samsung Electronics" />);
  orderFor('1');
  const dialog = await screen.findByRole('dialog', { name: 'Buy 1 share of Samsung Electronics' });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Buy' }));
  await vi.waitFor(() => expect(posts()).toHaveLength(1));
  expect(posts()[0]!.body!['requestKey']).toMatch(
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
  );
});

test('a browser without any random source says why the order cannot be placed (#197)', async () => {
  vi.stubGlobal('crypto', {});
  renderWithQuery(<MockOrder securityId={1} title="Samsung Electronics" />);
  orderFor('1');
  expect(await findLive('alert')).toHaveTextContent(
    'This browser cannot create an order key, so the order cannot be placed. Open the app over HTTPS and try again',
  );
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(posts()).toHaveLength(0);
});

test('the order type is a Buy/Sell segmented control and Buy is chosen first (#36)', () => {
  renderWithQuery(<MockOrder securityId={1} title="Samsung Electronics" />);
  const group = screen.getByRole('radiogroup', { name: 'Order type' });
  expect(
    within(group)
      .getAllByRole('radio')
      .map((radio) => radio.textContent),
  ).toEqual(['Buy', 'Sell']);
  expect(within(group).getByRole('radio', { name: 'Buy' })).toBeChecked();
});

test('the quantity stepper adds and removes one share and stops at 1,000,000 (#36)', () => {
  renderWithQuery(<MockOrder securityId={1} title="Samsung Electronics" />);
  const input = screen.getByLabelText('Quantity (shares)');
  fireEvent.click(screen.getByRole('button', { name: 'Increase quantity (shares)' }));
  expect(input).toHaveValue('1');
  fireEvent.click(screen.getByRole('button', { name: 'Increase quantity (shares)' }));
  expect(input).toHaveValue('2');
  fireEvent.click(screen.getByRole('button', { name: 'Decrease quantity (shares)' }));
  expect(input).toHaveValue('1');
  fireEvent.change(input, { target: { value: '1000000' } });
  fireEvent.click(screen.getByRole('button', { name: 'Increase quantity (shares)' }));
  expect(input).toHaveValue('1000000');
});

test('Sell all fills in the whole shares held, and only a sale shows it (#36)', () => {
  renderWithQuery(
    <MockOrder securityId={1} title="Samsung Electronics" heldQuantity="12.50000000" />,
  );
  expect(screen.queryByRole('button', { name: /Sell all/ })).toBeNull();
  fireEvent.click(screen.getByRole('radio', { name: 'Sell' }));
  fireEvent.click(screen.getByRole('button', { name: 'Sell all 12 held' }));
  expect(screen.getByLabelText('Quantity (shares)')).toHaveValue('12');
});

test('Sell all leaves out the shares of an open position and says where to sell them (#143)', () => {
  const { rerender } = renderWithQuery(
    <MockOrder
      securityId={1}
      title="Samsung Electronics"
      heldQuantity="16.00000000"
      reservedQuantity="14.00000000"
    />,
  );
  fireEvent.click(screen.getByRole('radio', { name: 'Sell' }));
  fireEvent.click(screen.getByRole('button', { name: 'Sell all 2 available' }));
  expect(screen.getByLabelText('Quantity (shares)')).toHaveValue('2');
  expect(screen.getByText(/14 shares belong to an open position/)).toHaveTextContent('Sell now');
  // Every share belongs to the position: nothing to sell here.
  rerender(
    <MockOrder
      securityId={1}
      title="Samsung Electronics"
      heldQuantity="14.00000000"
      reservedQuantity="14.00000000"
    />,
  );
  expect(screen.queryByRole('button', { name: /Sell all/ })).toBeNull();
  expect(screen.getByText(/14 shares belong to an open position/)).toBeInTheDocument();
});

test('nothing held shows no Sell all button (#36)', () => {
  renderWithQuery(<MockOrder securityId={1} title="Samsung Electronics" heldQuantity="0" />);
  fireEvent.click(screen.getByRole('radio', { name: 'Sell' }));
  expect(screen.queryByRole('button', { name: /Sell all/ })).toBeNull();
});

test('the sticky bar shows the amounts as the quantity changes, without making an order (#80)', async () => {
  renderWithQuery(<MockOrder securityId={1} title="Samsung Electronics" />);
  const bar = screen.getByTestId('order-live');
  expect(bar).toHaveTextContent('');

  fireEvent.change(screen.getByLabelText('Quantity (shares)'), { target: { value: '10' } });
  expect(bar).toHaveTextContent('Checking the order…');
  await waitFor(() =>
    expect(bar).toHaveTextContent('Fill ₩706,000 · fee ₩0 · cash after ₩9,294,000'),
  );
  expect(requests.map((request) => request.url)).toEqual([
    '/api/mock/accounts',
    '/api/mock/accounts/7/orders/preview?securityId=1&side=buy&quantity=10',
  ]);

  // An invalid quantity clears the bar and asks for nothing.
  fireEvent.change(screen.getByLabelText('Quantity (shares)'), { target: { value: '' } });
  expect(bar).toHaveTextContent('');
  expect(posts()).toHaveLength(0);
});

test('the sticky bar shows the problem when the cash is short or there is no close (#80)', async () => {
  preview = { ...krwPreview, problem: 'Not enough cash for this order' };
  renderWithQuery(<MockOrder securityId={1} title="Samsung Electronics" />);
  fireEvent.change(screen.getByLabelText('Quantity (shares)'), { target: { value: '1000' } });
  await waitFor(() =>
    expect(screen.getByTestId('order-live')).toHaveTextContent('Not enough cash for this order'),
  );

  preview = { ...krwPreview, price: null, priceDate: null, problem: null };
  fireEvent.change(screen.getByLabelText('Quantity (shares)'), { target: { value: '2' } });
  await waitFor(() =>
    expect(screen.getByTestId('order-live')).toHaveTextContent('No close price to fill at yet'),
  );
});

test('typing fast asks for the last quantity only (#80)', async () => {
  renderWithQuery(<MockOrder securityId={1} title="Samsung Electronics" />);
  for (const value of ['1', '12', '123']) {
    fireEvent.change(screen.getByLabelText('Quantity (shares)'), { target: { value } });
  }
  await waitFor(() => expect(screen.getByTestId('order-live')).toHaveTextContent('cash after'));
  const previews = requests.filter((request) => request.url.includes('/preview'));
  expect(previews).toHaveLength(1);
  expect(previews[0]!.url).toContain('quantity=123');
});

test('the order bar clears the tab bar on the page and sits at the edge in the sheet (#158)', () => {
  const { unmount } = renderWithQuery(<MockOrder securityId={1} title="Samsung Electronics" />);
  expect(screen.getByTestId('order-bar').className).toContain('bottom-[calc(3.5rem+');
  unmount();
  renderWithQuery(<MockOrder securityId={1} title="Samsung Electronics" inSheet />);
  expect(screen.getByTestId('order-bar')).toHaveClass('-bottom-6');
  expect(screen.getByTestId('order-bar').className).not.toContain('bottom-[calc(3.5rem+');
});
