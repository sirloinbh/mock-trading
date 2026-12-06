// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/load-state/
import { act, renderHook } from '@testing-library/react';
import { expect, test } from 'vitest';

import { useOptimistic } from './use-optimistic';

function deferred() {
  let resolve!: () => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<void>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

test('the new value shows at once and stays after the save works', async () => {
  const { result } = renderHook(() => useOptimistic(false));
  const save = deferred();
  let done!: Promise<boolean>;
  act(() => {
    done = result.current.run(true, () => save.promise);
  });
  expect(result.current.value).toBe(true);
  expect(result.current.pending).toBe(true);
  await act(async () => {
    save.resolve();
    await done;
  });
  expect(result.current.value).toBe(true);
  expect(result.current.pending).toBe(false);
  await expect(done).resolves.toBe(true);
});

test('a failed save goes back to the server value and reports false', async () => {
  const { result } = renderHook(() => useOptimistic('a'));
  const save = deferred();
  let done!: Promise<boolean>;
  act(() => {
    done = result.current.run('b', () => save.promise);
  });
  expect(result.current.value).toBe('b');
  await act(async () => {
    save.reject(new Error('offline'));
    await done;
  });
  expect(result.current.value).toBe('a');
  expect(result.current.pending).toBe(false);
  await expect(done).resolves.toBe(false);
});

test('an older failure arriving late does not undo a newer change', async () => {
  const { result } = renderHook(() => useOptimistic(1));
  const first = deferred();
  const second = deferred();
  let a!: Promise<boolean>;
  let b!: Promise<boolean>;
  act(() => {
    a = result.current.run(2, () => first.promise);
    b = result.current.run(3, () => second.promise);
  });
  expect(result.current.pending).toBe(true);
  await act(async () => {
    first.reject(new Error('late'));
    await a;
  });
  expect(result.current.value).toBe(3);
  expect(result.current.pending).toBe(true);
  await act(async () => {
    second.resolve();
    await b;
  });
  expect(result.current.value).toBe(3);
  expect(result.current.pending).toBe(false);
});

test('a new server value replaces the shown one', async () => {
  const { result, rerender } = renderHook(({ value }) => useOptimistic(value), {
    initialProps: { value: 1 },
  });
  await act(async () => {
    await result.current.run(2, () => Promise.resolve());
  });
  expect(result.current.value).toBe(2);
  rerender({ value: 5 });
  expect(result.current.value).toBe(5);
});
