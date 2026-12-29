import { screen } from '@testing-library/react';
import { beforeEach, expect, test, vi } from 'vitest';

import { MockTradingPage } from './mock-trading';
import { renderWithQuery } from './test/query';

const security = { id: 1, symbol: '005930', name: 'Samsung Electronics' };

beforeEach(() => {
  const answers: [RegExp, unknown][] = [
    [
      /\/next-day-questions$/,
      {
        questions: [
          {
            id: 1,
            positionId: 7,
            questionDate: '2026-11-25',
            status: 'open',
            security,
            quantity: '14',
            buy: { price: '70100', amountKrw: 981_400 },
          },
        ],
      },
    ],
    [/\/positions$/, { positions: [] }],
    [
      /\/holdings$/,
      {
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
    ],
    [/\/snapshots$/, { startDate: '2026-11-01', initialCashKrw: 10_000_000, snapshots: [] }],
    [
      /\/return(\?|$)/,
      {
        account: {
          startDate: null,
          endDate: null,
          startValueKrw: null,
          endValueKrw: null,
          netCashFlowKrw: 0,
          days: 0,
          returnPct: null,
        },
        benchmarks: [],
      },
    ],
    [/\/orders\/journal$/, { entries: [], hasMore: false }],
    [/\/orders$/, { orders: [], hasMore: false, securities: [] }],
    [/\/api\/picks$/, { date: '2026-11-25', pick: null }],
    [
      /\/api\/mock\/accounts$/,
      {
        account: {
          id: 7,
          initialCashKrw: 10_000_000,
          cashKrw: 10_000_000,
          createdAt: '2026-11-01T00:00:00.000Z',
          closedAt: null,
        },
        closedAccounts: [
          {
            id: 6,
            initialCashKrw: 5_000_000,
            cashKrw: 4_000_000,
            createdAt: '2026-10-01T00:00:00.000Z',
            closedAt: '2026-11-01T00:00:00.000Z',
          },
        ],
      },
    ],
  ];
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) => {
      const found = answers.find(([path]) => path.test(url));
      if (!found) throw new Error(`Unexpected request: ${url}`);
      return Promise.resolve(new Response(JSON.stringify(found[1])));
    }),
  );
});

test('what waits for the user comes first and the records come last (#152)', async () => {
  renderWithQuery(<MockTradingPage health={{ state: 'ok', today: '2026-11-25' }} />);
  await screen.findByRole('heading', { name: 'Keep or sell' });
  await screen.findByRole('heading', { name: 'Trade history' });
  expect(
    screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent),
  ).toEqual([
    'Keep or sell',
    "Today's Claude pick",
    'Mock trading account',
    'Positions',
    'Find a security',
    'Return trend',
    'Return of your decisions',
    'Trade journal',
    'Trade history',
    'Previous accounts',
  ]);
});
