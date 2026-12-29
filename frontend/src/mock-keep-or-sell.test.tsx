import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, expect, test, vi } from 'vitest';

import { MockKeepOrSell } from './mock-keep-or-sell';
import { renderWithQuery } from './test/query';

const question = (over: Record<string, unknown> = {}) => ({
  id: 5,
  positionId: 7,
  questionDate: '2026-11-25',
  status: 'open',
  security: { id: 1, symbol: '005930', name: 'Samsung Electronics' },
  quantity: '20.00000000',
  buy: { price: '70100.0000', amountKrw: 1_402_000 },
  ...over,
});

let questions: unknown[];
let posts: { url: string; body: unknown }[];
let bid: string | undefined;
let postAnswer: { status: number; body: unknown };

beforeEach(() => {
  questions = [question()];
  posts = [];
  bid = '71000';
  postAnswer = { status: 200, body: { question: question({ status: 'sold' }) } };
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init?: RequestInit) => {
      const json = (body: unknown, status = 200) =>
        Promise.resolve(new Response(JSON.stringify(body), { status }));
      if (init?.method === 'POST') {
        posts.push({ url, body: JSON.parse(String(init.body)) });
        if (postAnswer.status === 200)
          questions = [(postAnswer.body as { question: unknown }).question];
        return json(postAnswer.body, postAnswer.status);
      }
      if (url === '/api/mock/quotes/1')
        return bid
          ? json({ bids: [{ price: bid, quantity: '5' }] })
          : json({ error: 'The market is closed, so there is no order book' }, 409);
      if (url.endsWith('/api/mock/accounts'))
        return json({ account: { id: 3 }, closedAccounts: [] });
      return json({ questions });
    }),
  );
});

test('shows an open question with Keep and Sell, and Sell needs a second press (#153)', async () => {
  renderWithQuery(<MockKeepOrSell />);
  const row = within(await screen.findByRole('listitem', { name: 'Samsung Electronics' }));
  expect(row.getByText(/20 shares bought at ₩70,100/)).toBeInTheDocument();
  fireEvent.click(row.getByRole('button', { name: 'Sell' }));
  const dialog = await screen.findByRole('dialog', {
    name: 'Sell 20 shares of Samsung Electronics',
  });
  expect(dialog).toHaveTextContent('The best bid is ₩71,000 now');
  expect(posts).toEqual([]);
  fireEvent.click(within(dialog).getByRole('button', { name: 'Sell' }));
  await waitFor(() =>
    expect(posts).toEqual([
      { url: '/api/mock/positions/7/next-day', body: { answer: 'sell', source: 'web' } },
    ]),
  );
  expect(await screen.findByText('Samsung Electronics: sold')).toBeInTheDocument();
  const done = within(await screen.findByRole('listitem', { name: 'Samsung Electronics' }));
  expect(await done.findByText('Sold')).toBeInTheDocument();
  expect(done.queryByRole('button')).not.toBeInTheDocument();
});

test('before the market opens Sell still asks, without a price, and cancelling sends nothing (#153)', async () => {
  bid = undefined;
  renderWithQuery(<MockKeepOrSell />);
  const button = await screen.findByRole('button', { name: 'Sell' });
  fireEvent.click(button);
  const dialog = await screen.findByRole('dialog');
  expect(dialog).toHaveTextContent('There is no live price right now');
  expect(dialog).toHaveTextContent('once the market is open');
  fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(posts).toEqual([]);
  await waitFor(() => expect(button).toHaveFocus());
});

test('a refused sale closes the dialog and shows the reason (#153)', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  postAnswer = { status: 409, body: { error: 'The question closed at 15:00' } };
  renderWithQuery(<MockKeepOrSell />);
  fireEvent.click(await screen.findByRole('button', { name: 'Sell' }));
  const dialog = await screen.findByRole('dialog');
  fireEvent.click(within(dialog).getByRole('button', { name: 'Sell' }));
  expect(await screen.findByText('The question closed at 15:00')).toBeInTheDocument();
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
});

test('keep says so', async () => {
  postAnswer = { status: 200, body: { question: question({ status: 'kept' }) } };
  renderWithQuery(<MockKeepOrSell />);
  fireEvent.click(await screen.findByRole('button', { name: 'Keep' }));
  expect(await screen.findByText('Samsung Electronics: kept')).toBeInTheDocument();
});

test('shows the server reason when the question already closed', async () => {
  postAnswer = { status: 409, body: { error: 'The question closed at 15:00' } };
  renderWithQuery(<MockKeepOrSell />);
  fireEvent.click(await screen.findByRole('button', { name: 'Keep' }));
  expect(await screen.findByText('The question closed at 15:00')).toBeInTheDocument();
});

test('shows nothing when there is no question today', async () => {
  questions = [];
  const { container } = renderWithQuery(<MockKeepOrSell />);
  await waitFor(() => expect(globalThis.fetch).toHaveBeenCalledTimes(2));
  expect(container).toBeEmptyDOMElement();
});

test('opened from "Answer now", the card takes the focus once its questions are there (#152)', async () => {
  window.history.replaceState(null, '', '/mock-trading#keep-or-sell');
  try {
    renderWithQuery(<MockKeepOrSell />);
    const heading = await screen.findByRole('heading', { name: 'Keep or sell' });
    await waitFor(() => expect(heading).toHaveFocus());
    expect(heading.closest('#keep-or-sell')).not.toBeNull();
  } finally {
    window.history.replaceState(null, '', '/');
  }
});

test('without the link the card leaves the focus alone (#152)', async () => {
  renderWithQuery(<MockKeepOrSell />);
  expect(await screen.findByRole('heading', { name: 'Keep or sell' })).not.toHaveFocus();
});

/** Two open questions; an answer closes the one that was asked about and moves it to the end, like the server. */
function serveTwo() {
  const second = question({
    id: 6,
    positionId: 8,
    security: { id: 1, symbol: '000660', name: 'SK hynix' },
  });
  questions = [question(), second];
  const { fetch: original } = globalThis;
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init?: RequestInit) => {
      if (init?.method !== 'POST') return original(url, init);
      const id = url.includes('/7/') ? 5 : 6;
      const { answer } = JSON.parse(String(init.body)) as { answer: string };
      const status = answer === 'keep' ? 'kept' : 'sold';
      const all = questions as ReturnType<typeof question>[];
      const done = { ...all.find((entry) => entry.id === id)!, status };
      questions = [...all.filter((entry) => entry.id !== id), done];
      return Promise.resolve(new Response(JSON.stringify({ question: done })));
    }),
  );
}
const row = (name: string) => within(screen.getByRole('listitem', { name }));

test('after Keep the focus goes to the next open question, then to the heading (#156)', async () => {
  serveTwo();
  renderWithQuery(<MockKeepOrSell />);
  await screen.findByRole('listitem', { name: 'SK hynix' });
  const first = row('Samsung Electronics').getByRole('button', { name: 'Keep' });
  first.focus();
  fireEvent.click(first);
  await row('Samsung Electronics').findByText('Kept');
  const next = row('SK hynix').getByRole('button', { name: 'Keep' });
  await waitFor(() => expect(next).toHaveFocus());
  fireEvent.click(next);
  await row('SK hynix').findByText('Kept');
  await waitFor(() => expect(screen.getByRole('heading', { name: 'Keep or sell' })).toHaveFocus());
});

test('after Sell the focus goes to the next open question (#156)', async () => {
  serveTwo();
  renderWithQuery(<MockKeepOrSell />);
  await screen.findByRole('listitem', { name: 'SK hynix' });
  fireEvent.click(row('Samsung Electronics').getByRole('button', { name: 'Sell' }));
  const dialog = await screen.findByRole('dialog');
  fireEvent.click(within(dialog).getByRole('button', { name: 'Sell' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  await row('Samsung Electronics').findByText('Sold');
  expect(row('SK hynix').getByRole('button', { name: 'Keep' })).toHaveFocus();
});
