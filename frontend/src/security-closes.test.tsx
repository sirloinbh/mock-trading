import { fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

import { SecurityCloses } from './security-closes';
import { forgetQueryClient, renderWithQuery } from './test/query';

// The chart itself is checked in security-closes-chart.test.tsx; here it only reports the days it was given.
vi.mock('./security-closes-chart', () => ({
  SecurityClosesChart: ({ points }: { points: { date: string }[] }) => (
    <p data-testid="chart">{points.map((point) => point.date).join(',')}</p>
  ),
}));

let body: unknown;
let status: number;
let urls: string[];

beforeEach(() => {
  // 2026-11-10 in Seoul.
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-11-10T03:00:00Z'));
  urls = [];
  status = 200;
  body = {
    currency: 'KRW',
    closes: [
      { date: '2026-11-05', close: '70000.0000' },
      { date: '2026-11-06', close: '70600.0000' },
    ],
  };
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) => {
      urls.push(url);
      return Promise.resolve(new Response(JSON.stringify(body), { status }));
    }),
  );
});

afterEach(() => {
  vi.useRealTimers();
  forgetQueryClient();
});

const show = () => renderWithQuery(<SecurityCloses securityId={1} title="Samsung Electronics" />);

test('it asks for three months by default and draws the closes with a table under them (#38)', async () => {
  show();
  expect(await screen.findByTestId('chart')).toHaveTextContent('2026-11-05,2026-11-06');
  expect(urls).toEqual(['/api/prices/securities/1/closes?from=2026-08-10']);
  expect(screen.getByRole('radio', { name: '3M' })).toBeChecked();
  const table = screen.getByRole('table', { name: 'Daily close by date' });
  const rows = within(table).getAllByRole('row').slice(1);
  expect(rows.map((row) => row.textContent)).toEqual(['Nov 6₩70,600', 'Nov 5₩70,000']);
});

test('the period chips ask for one month and one year (#38)', async () => {
  show();
  await screen.findByTestId('chart');
  fireEvent.click(screen.getByRole('radio', { name: '1M' }));
  await vi.waitFor(() => expect(urls).toContain('/api/prices/securities/1/closes?from=2026-10-10'));
  fireEvent.click(screen.getByRole('radio', { name: '1Y' }));
  await vi.waitFor(() => expect(urls).toContain('/api/prices/securities/1/closes?from=2025-11-10'));
});

test('no stored closes say so, without a chart (#38)', async () => {
  body = { currency: 'KRW', closes: [] };
  show();
  expect(await screen.findByText('No closes are stored for this period.')).toBeInTheDocument();
  expect(screen.queryByTestId('chart')).toBeNull();
});

test('a failed load shows an error with Try again (#38)', async () => {
  status = 500;
  body = { error: 'boom' };
  show();
  expect(await screen.findByRole('alert', {}, { timeout: 5000 })).toHaveTextContent(
    'Could not load the daily closes',
  );
  status = 200;
  body = { currency: 'KRW', closes: [{ date: '2026-11-06', close: '70600.0000' }] };
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(await screen.findByTestId('chart')).toBeInTheDocument();
});
