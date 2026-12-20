import { render, screen, within } from '@testing-library/react';
import { expect, test, vi } from 'vitest';

import { App } from './app';

test('shows the server status from /api/health', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) =>
      Promise.resolve(
        new Response(
          JSON.stringify(
            url === '/api/settings' ? { saved: true, settings: {} } : { status: 'ok' },
          ),
          { status: 200 },
        ),
      ),
    ),
  );
  render(<App />);
  expect(screen.getByRole('heading', { name: 'Overview' })).toBeInTheDocument();
  expect(await screen.findByText('Server connected')).toBeInTheDocument();
});

test('the menu has the Overview, Mock trading and Settings pages', () => {
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) =>
      Promise.resolve(
        new Response(
          JSON.stringify(
            url === '/api/settings' ? { saved: true, settings: {} } : { status: 'ok' },
          ),
          { status: 200 },
        ),
      ),
    ),
  );
  render(<App />);
  expect(screen.getAllByRole('link', { name: 'Mock trading' })[0]).toHaveAttribute(
    'href',
    '/mock-trading',
  );
  expect(screen.getAllByRole('link', { name: 'Settings' })[0]).toHaveAttribute('href', '/settings');
});

test('a bottom tab bar lists the three pages and marks the current one (#35)', () => {
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) =>
      Promise.resolve(
        new Response(
          JSON.stringify(
            url === '/api/settings' ? { saved: true, settings: {} } : { status: 'ok' },
          ),
          { status: 200 },
        ),
      ),
    ),
  );
  render(<App />);
  const bar = document.querySelector<HTMLElement>('[data-slot="bottom-tab-bar"]');
  expect(bar).not.toBeNull();
  const links = within(bar as HTMLElement).getAllByRole('link');
  expect(links.map((link) => link.textContent)).toEqual(['Overview', 'Mock trading', 'Settings']);
  expect(links[0]).toHaveAttribute('aria-current', 'page');
  // Three pages fit in the bar, so there is no "More" tab.
  expect(within(bar as HTMLElement).queryByRole('button', { name: 'More' })).toBeNull();
});
