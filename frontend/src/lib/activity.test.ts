// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/lib/
import { act, renderHook } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';

import { activityCount, beginActivity, trackActivity, useActivity } from './activity';
import { requestJson } from './api';

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

function answer(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

test('beginActivity counts once and its end is safe to call twice', () => {
  const end = beginActivity();
  expect(activityCount()).toBe(1);
  end();
  end();
  expect(activityCount()).toBe(0);
});

test('trackActivity counts the work while it runs, for a promise or a function, and also when it fails', async () => {
  let finish!: (value: string) => void;
  const tracked = trackActivity(new Promise<string>((resolve) => (finish = resolve)));
  expect(activityCount()).toBe(1);
  finish('done');
  await expect(tracked).resolves.toBe('done');
  expect(activityCount()).toBe(0);
  await expect(trackActivity(() => Promise.reject(new Error('no')))).rejects.toThrow('no');
  expect(activityCount()).toBe(0);
  await expect(
    trackActivity(() => {
      throw new Error('at once');
    }),
  ).rejects.toThrow('at once');
  expect(activityCount()).toBe(0);
});

test('a request counts while it runs, for success and failure (#313)', async () => {
  let reply!: (response: Response) => void;
  vi.spyOn(globalThis, 'fetch').mockImplementation(
    () => new Promise<Response>((resolve) => (reply = resolve)),
  );
  const ok = requestJson('/api/items');
  expect(activityCount()).toBe(1);
  reply(answer(200, { items: [] }));
  await ok;
  expect(activityCount()).toBe(0);
  const failed = requestJson('/api/items');
  expect(activityCount()).toBe(1);
  reply(answer(500, { error: 'Broken' }));
  await expect(failed).rejects.toThrow('Broken');
  expect(activityCount()).toBe(0);
});

test('a request that is aborted or times out stops counting (#313)', async () => {
  vi.spyOn(globalThis, 'fetch').mockImplementation(
    (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () =>
          reject(new DOMException('aborted', 'AbortError')),
        );
      }),
  );
  const controller = new AbortController();
  const aborted = requestJson('/api/items', { signal: controller.signal });
  expect(activityCount()).toBe(1);
  controller.abort();
  await expect(aborted).rejects.toMatchObject({ kind: 'abort' });
  expect(activityCount()).toBe(0);
  vi.useFakeTimers();
  const slow = requestJson('/api/items', { timeoutMs: 1000 });
  expect(activityCount()).toBe(1);
  const settled = expect(slow).rejects.toMatchObject({ kind: 'timeout' });
  await vi.advanceTimersByTimeAsync(1000);
  await settled;
  expect(activityCount()).toBe(0);
});

test('a background request is not counted (#313)', async () => {
  vi.spyOn(globalThis, 'fetch').mockResolvedValue(answer(200, { ok: true }));
  const polled = requestJson('/api/status', { background: true });
  expect(activityCount()).toBe(0);
  await polled;
  expect(activityCount()).toBe(0);
});

test('useActivity follows the count', () => {
  const { result } = renderHook(() => useActivity());
  expect(result.current).toBe(false);
  let end!: () => void;
  act(() => {
    end = beginActivity();
  });
  expect(result.current).toBe(true);
  act(() => end());
  expect(result.current).toBe(false);
});
