import { fireEvent, screen } from '@testing-library/react';
import { expect, test, vi } from 'vitest';

import { MockTradingPage } from './mock-trading';
import { renderWithQuery } from './test/query';

// The file of the sections cannot be loaded the first time (an old tab after a deploy, offline), then can. Reading its
// export fails the first time, as in mock-returns-chart-error.test.tsx.
const file = vi.hoisted(() => ({ reads: 0 }));
vi.mock('./mock-sections', () => ({
  get MockSections() {
    file.reads += 1;
    if (file.reads === 1) throw new Error('Failed to fetch dynamically imported module');
    return () => <p>Sections</p>;
  },
}));

test('when the page content does not load, the heading stays and Try again loads it (#152)', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  renderWithQuery(<MockTradingPage health={{ state: 'ok', today: '2026-11-25' }} />);
  const heading = screen.getByRole('heading', { name: 'Mock trading' });
  expect(screen.getByRole('status', { name: 'Loading the page' })).toBeInTheDocument();
  expect(
    await screen.findByText('Could not load this page. Check the connection.'),
  ).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(await screen.findByText('Sections')).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Mock trading' })).toBe(heading);
});
