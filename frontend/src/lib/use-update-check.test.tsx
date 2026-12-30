// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/lib/
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

import { htmlBuildId, pageBuildId, useUpdateCheck } from './use-update-check';

const page = (entry: string) =>
  `<!doctype html><html><head><script type="module" crossorigin src="${entry}"></script></head><body></body></html>`;

function setVisibility(state: 'visible' | 'hidden') {
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(state);
}

let served = page('/assets/index-aaa.js');
const fetchMock = vi.fn(() => Promise.resolve(new Response(served)));

beforeEach(() => {
  vi.useFakeTimers();
  document.head.innerHTML = '<script type="module" src="/assets/index-aaa.js"></script>';
  served = page('/assets/index-aaa.js');
  fetchMock.mockClear();
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  document.head.innerHTML = '';
});

async function tick(ms: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

test('the build id is the module script addresses of the page and of a fetched index.html', () => {
  expect(pageBuildId()).toBe('/assets/index-aaa.js');
  expect(htmlBuildId(page('/assets/index-bbb.js'))).toBe('/assets/index-bbb.js');
  expect(htmlBuildId('<html><body>no script</body></html>')).toBe('');
});

test('reports nothing while the served id is the same', async () => {
  const { result } = renderHook(() => useUpdateCheck({ intervalMs: 1000 }));
  await tick(3000);
  expect(fetchMock).toHaveBeenCalledTimes(3);
  expect(fetchMock).toHaveBeenCalledWith('/index.html', { cache: 'no-store' });
  expect(result.current).toBeUndefined();
});

test('reports the new id once the served id changes', async () => {
  const { result } = renderHook(() => useUpdateCheck({ intervalMs: 1000 }));
  await tick(1000);
  expect(result.current).toBeUndefined();
  served = page('/assets/index-bbb.js');
  await tick(1000);
  expect(result.current).toBe('/assets/index-bbb.js');
});

test('checks pause while the tab is hidden and run again when it becomes visible', async () => {
  setVisibility('hidden');
  const { result } = renderHook(() => useUpdateCheck({ intervalMs: 1000 }));
  served = page('/assets/index-bbb.js');
  await tick(5000);
  expect(fetchMock).not.toHaveBeenCalled();
  setVisibility('visible');
  await act(async () => {
    document.dispatchEvent(new Event('visibilitychange'));
    await vi.advanceTimersByTimeAsync(0);
  });
  expect(fetchMock).toHaveBeenCalledTimes(1);
  expect(result.current).toBe('/assets/index-bbb.js');
});

test('a failed check stays silent and the next one still works', async () => {
  const { result } = renderHook(() => useUpdateCheck({ intervalMs: 1000 }));
  fetchMock.mockRejectedValueOnce(new TypeError('offline'));
  await tick(1000);
  fetchMock.mockResolvedValueOnce(new Response('nope', { status: 500 }));
  await tick(1000);
  fetchMock.mockResolvedValueOnce(new Response('<html></html>'));
  await tick(1000);
  expect(result.current).toBeUndefined();
  served = page('/assets/index-bbb.js');
  await tick(1000);
  expect(result.current).toBe('/assets/index-bbb.js');
});

test('does nothing when disabled or when the page has no module script', async () => {
  renderHook(() => useUpdateCheck({ intervalMs: 1000, enabled: false }));
  document.head.innerHTML = '';
  renderHook(() => useUpdateCheck({ intervalMs: 1000 }));
  await tick(3000);
  expect(fetchMock).not.toHaveBeenCalled();
});
