import { render, screen } from '@testing-library/react';
import { expect, test, vi } from 'vitest';

import { App } from './app';

test('shows the server status from /api/health', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(() => Promise.resolve(new Response(JSON.stringify({ status: 'ok' }), { status: 200 }))),
  );
  render(<App />);
  expect(screen.getByRole('heading', { name: 'Overview' })).toBeInTheDocument();
  expect(await screen.findByText('Server connected')).toBeInTheDocument();
});

test('the menu has the Overview, Mock trading and Settings pages', () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(() => Promise.resolve(new Response(JSON.stringify({ status: 'ok' }), { status: 200 }))),
  );
  render(<App />);
  expect(screen.getAllByRole('link', { name: 'Mock trading' })[0]).toHaveAttribute(
    'href',
    '/mock-trading',
  );
  expect(screen.getAllByRole('link', { name: 'Settings' })[0]).toHaveAttribute('href', '/settings');
});
