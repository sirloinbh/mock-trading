import { fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

import { BackupSettings } from './backup-settings';
import { renderWithQuery } from './test/query';

type Call = { url: string; method: string; body?: string | undefined };
let calls: Call[];
let restore: { status: number; body: unknown };

beforeEach(() => {
  calls = [];
  restore = { status: 200, body: { restored: {} } };
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init?: RequestInit) => {
      const method = init?.method ?? 'GET';
      calls.push({ url, method, body: init?.body as string | undefined });
      if (url === '/api/backup') {
        return Promise.resolve(
          new Response(JSON.stringify({ app: 'mock-trading', format: 1, tables: {} }), {
            status: 200,
          }),
        );
      }
      return Promise.resolve(
        new Response(JSON.stringify(restore.body), { status: restore.status }),
      );
    }),
  );
  vi.stubGlobal(
    'URL',
    Object.assign(URL, { createObjectURL: () => 'blob:x', revokeObjectURL: () => {} }),
  );
});
afterEach(() => vi.unstubAllGlobals());

test('Download backup fetches the backup and says it was downloaded', async () => {
  renderWithQuery(<BackupSettings />);
  fireEvent.click(screen.getByRole('button', { name: 'Download backup' }));
  expect(await screen.findByText('Backup downloaded.')).toBeInTheDocument();
  expect(calls.map((c) => `${c.method} ${c.url}`)).toEqual(['GET /api/backup']);
});

const choose = (text: string) => {
  const input = document.querySelector('input[type="file"]') as HTMLInputElement;
  const file = new File([text], 'backup.json', { type: 'application/json' });
  fireEvent.change(input, { target: { files: [file] } });
};

test('Restore asks first, then sends the file and says it was restored', async () => {
  renderWithQuery(<BackupSettings />);
  choose('{"app":"mock-trading","format":1}');
  fireEvent.click(await screen.findByRole('button', { name: 'Restore' }));
  expect(await screen.findByText('Backup restored.')).toBeInTheDocument();
  const sent = calls.find((c) => c.url === '/api/backup/restore');
  expect(sent?.method).toBe('POST');
  expect(JSON.parse(sent!.body!)).toEqual({ app: 'mock-trading', format: 1 });
});

test('a server refusal is shown with its reason', async () => {
  restore = {
    status: 409,
    body: { error: 'Restore needs an empty database: some trading data is already stored here' },
  };
  renderWithQuery(<BackupSettings />);
  choose('{"app":"mock-trading","format":1}');
  fireEvent.click(await screen.findByRole('button', { name: 'Restore' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Restore needs an empty database');
});

test('a file that is not JSON is refused before anything is sent', async () => {
  renderWithQuery(<BackupSettings />);
  choose('not json');
  fireEvent.click(await screen.findByRole('button', { name: 'Restore' }));
  await waitFor(() =>
    expect(screen.getByRole('alert')).toHaveTextContent('not a valid JSON backup'),
  );
  expect(calls).toEqual([]);
});
