import { render, screen } from '@testing-library/react';
import { expect, test, vi } from 'vitest';

import { App } from './app';

// #150 The app's own query client, not the one of the screen tests. In its own file: the client keeps its cache for
// as long as the module lives, so another test's answers would be served here.
test('a 4xx answer shows at once and is not asked again', async () => {
  const asked: string[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) => {
      asked.push(url);
      if (url === '/api/mock/accounts') {
        return Promise.resolve(
          new Response(JSON.stringify({ error: 'The market is closed' }), { status: 409 }),
        );
      }
      return Promise.resolve(
        new Response(
          JSON.stringify(
            url === '/api/settings' ? { saved: true, settings: {} } : { status: 'ok' },
          ),
        ),
      );
    }),
  );
  render(<App />);
  expect(await screen.findByText('Could not load this card.')).toBeInTheDocument();
  expect(asked.filter((url) => url === '/api/mock/accounts')).toHaveLength(1);
});
