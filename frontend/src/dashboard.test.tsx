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

const normal = (): Record<string, Answer> => ({
  'GET /api/mock/accounts': () => json({ account: { id: 7 }, closedAccounts: [] }),
  'GET /api/mock/accounts/7/holdings': () => json(holdings),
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
const value = (region: HTMLElement, label: string) =>
  within(region).getByText(label, { selector: 'dt' }).nextElementSibling?.textContent;

test('the mock card shows the same values as the Mock trading page and links to it', async () => {
  serve(normal());
  show();
  const mock = card('Mock trading');
  expect(await within(mock).findByText('₩10,500,000')).toBeInTheDocument();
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
  expect(await screen.findByText(/No mock account yet/)).toBeInTheDocument();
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
  expect(await within(mock).findByText('-₩250,000')).toBeInTheDocument();
  expect(value(mock, 'Total assets')).toBe('-');
  expect(value(mock, 'Return')).toBe('-2.5%');
});
