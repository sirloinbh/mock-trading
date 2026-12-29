import { fireEvent, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { expect, test, vi } from 'vitest';

import { DashboardPage } from './dashboard';
import { renderWithQuery } from './test/query';
import { unexpectedRequest } from './test/unexpected';

type Answer = () => Promise<Response>;

const json = (body: unknown, status = 200) =>
  Promise.resolve(new Response(JSON.stringify(body), { status }));
const fail = () => json({ error: 'boom' }, 500);

const holdings = {
  summary: { cashKrw: 4_000_000, totalKrw: 10_500_000, profitKrw: 500_000, returnPct: '5.00' },
  holdings: [],
};

const snapshots = (days: number) => ({
  startDate: '2026-10-01',
  initialCashKrw: 10_000_000,
  snapshots: Array.from({ length: days }, (_, index) => ({
    date: `2026-10-${String(index + 2).padStart(2, '0')}`,
    totalKrw: 10_000_000 + index * 10_000,
    profitKrw: index * 10_000,
    returnPct: (index * 0.1).toFixed(2),
  })),
});

const normal = (): Record<string, Answer> => ({
  'GET /api/mock/accounts': () => json({ account: { id: 7 }, closedAccounts: [] }),
  'GET /api/mock/accounts/7/holdings': () => json(holdings),
  'GET /api/mock/accounts/7/snapshots': () => json(snapshots(30)),
  'GET /api/mock/accounts/7/next-day-questions': () => json({ questions: [] }),
});

// A request the test does not list fails the test (#183), not the card.
function serve(answers: Record<string, Answer>) {
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init: RequestInit = {}) => {
      const method = init.method ?? 'GET';
      const answer = answers[`${method} ${url}`];
      return answer ? answer() : unexpectedRequest(method, url);
    }),
  );
}

const show = () =>
  renderWithQuery(
    <MemoryRouter>
      <DashboardPage health={{ state: 'ok', today: '2026-11-16' }} />
    </MemoryRouter>,
  );

const card = (name: string) => screen.getByRole('region', { name });
// The KPI card named `label` and its big value.
const value = (region: HTMLElement, label: string) =>
  within(region)
    .getByText(label)
    .closest('[data-slot="stat"]')
    ?.querySelector('[data-slot="stat-value"]')?.textContent;

test('the mock card shows the same values as the Mock trading page and links to it', async () => {
  serve(normal());
  show();
  const mock = card('Mock trading');
  await within(mock).findByText('Gain/loss');
  expect(value(mock, 'Total assets')).toBe('₩10,500,000');
  expect(value(mock, 'Gain/loss')).toBe('+₩500,000');
  expect(value(mock, 'Return')).toBe('+5%');
  expect(within(mock).getByRole('link')).toHaveAttribute('href', '/mock-trading');
});

test('without a mock account the card says so', async () => {
  serve({
    ...normal(),
    'GET /api/mock/accounts': () => json({ account: null, closedAccounts: [] }),
  });
  show();
  expect(await screen.findByText('No mock account yet')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Create account' })).toHaveAttribute(
    'href',
    '/mock-trading',
  );
});

test('mock values: a loss is signed, values without a price show -, and a failed holdings request retries', async () => {
  const answers = { ...normal(), 'GET /api/mock/accounts/7/holdings': fail };
  serve(answers);
  show();
  const mock = card('Mock trading');
  expect(await within(mock).findByText('Could not load this card.')).toBeInTheDocument();
  answers['GET /api/mock/accounts/7/holdings'] = () =>
    json({
      summary: { cashKrw: 0, totalKrw: null, profitKrw: -250_000, returnPct: '-2.50' },
      holdings: [],
    });
  fireEvent.click(within(mock).getByRole('button', { name: 'Retry loading Mock trading' }));
  await within(mock).findByText('Gain/loss');
  await vi.waitFor(() => expect(value(mock, 'Gain/loss')).toBe('-₩250,000'));
  expect(value(mock, 'Total assets')).toBe('-');
  expect(value(mock, 'Return')).toBe('-2.5%');
});

test('30 saved days draw a sparkline with a text alternative (#37)', async () => {
  serve(normal());
  show();
  const line = await screen.findByRole('img', {
    name: /^Return by day: 0% on Oct 1, \+2\.9% on Oct 31, 31 days$/,
  });
  expect(line.querySelector('polyline')).not.toBeNull();
});

test('fewer than two days draw no sparkline, and a failed trend keeps the KPI cards (#37)', async () => {
  serve({ ...normal(), 'GET /api/mock/accounts/7/snapshots': fail });
  show();
  await screen.findByText('Total assets');
  expect(screen.queryByRole('img')).toBeNull();
  expect(value(card('Mock trading'), 'Return')).toBe('+5%');
});

test('open keep-or-sell questions show an alert banner (#37)', async () => {
  serve({
    ...normal(),
    'GET /api/mock/accounts/7/next-day-questions': () =>
      json({
        questions: [
          { id: 1, status: 'open' },
          { id: 2, status: 'open' },
          { id: 3, status: 'kept' },
        ],
      }),
  });
  show();
  expect(await screen.findByRole('alert')).toHaveTextContent(
    '2 keep-or-sell questions are waiting for today.',
  );
  expect(screen.getByRole('link', { name: 'Answer now' })).toHaveAttribute(
    'href',
    '/mock-trading#keep-or-sell',
  );
});

test.each(['kept', 'sell_queued', 'sold', 'expired'])(
  'a question that is %s shows no banner (#145)',
  async (status) => {
    serve({
      ...normal(),
      'GET /api/mock/accounts/7/next-day-questions': () => json({ questions: [{ id: 1, status }] }),
    });
    show();
    await screen.findByText('Total assets');
    expect(screen.queryByRole('alert')).toBeNull();
  },
);

test('no open questions show no banner, and the cards show a loading state first (#37)', async () => {
  serve(normal());
  show();
  expect(screen.getByRole('status', { name: 'Loading' })).toBeInTheDocument();
  await screen.findByText('Total assets');
  expect(screen.queryByRole('alert')).toBeNull();
});
