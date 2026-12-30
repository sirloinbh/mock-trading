// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/update-prompt/
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

import { UpdatePrompt } from './update-prompt';

const page = (entry: string) =>
  `<html><head><script type="module" src="${entry}"></script></head></html>`;
let served = page('/assets/index-aaa.js');

beforeEach(() => {
  vi.useFakeTimers();
  document.head.innerHTML = '<script type="module" src="/assets/index-aaa.js"></script>';
  served = page('/assets/index-aaa.js');
  vi.stubGlobal(
    'fetch',
    vi.fn(() => Promise.resolve(new Response(served))),
  );
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  document.head.innerHTML = '';
});

async function tick(ms: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

test('no prompt while the id is the same; one prompt when it changes', async () => {
  render(<UpdatePrompt intervalMs={1000} />);
  await tick(2000);
  expect(screen.queryByText('A new version is ready')).toBeNull();
  served = page('/assets/index-bbb.js');
  await tick(1000);
  expect(screen.getByRole('status')).toHaveTextContent('A new version is ready');
  expect(screen.getAllByText('A new version is ready')).toHaveLength(1);
});

test('"Reload" reloads the page', () => {
  const onReload = vi.fn();
  render(<UpdatePrompt version="v2" onReload={onReload} />);
  fireEvent.click(screen.getByRole('button', { name: 'Reload' }));
  expect(onReload).toHaveBeenCalledTimes(1);
});

test('"Later" hides it for that version and a newer version shows it again', async () => {
  render(<UpdatePrompt intervalMs={1000} />);
  served = page('/assets/index-bbb.js');
  await tick(1000);
  fireEvent.click(screen.getByRole('button', { name: 'Later' }));
  await tick(3000);
  expect(screen.queryByText('A new version is ready')).toBeNull();
  served = page('/assets/index-ccc.js');
  await tick(1000);
  expect(screen.getByText('A new version is ready')).toBeInTheDocument();
});
