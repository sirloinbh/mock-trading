// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/lib/
import { afterEach, expect, test, vi } from 'vitest';

import { confirmCapture, nameText, proposeCapture, valueLines, valueRows } from './ai-capture';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

test('names become words, camelCase included (#388)', () => {
  expect(nameText('add_workout')).toBe('Add workout');
  expect(nameText('weightKg')).toBe('Weight kg');
  expect(nameText('userID')).toBe('User ID');
  expect(nameText('perceivedEffortRpe')).toBe('Perceived effort rpe');
});

test('a nested proposal becomes short labelled rows, never JSON (#388)', () => {
  expect(
    valueRows({
      name: 'Bench press',
      weightKg: 60,
      warmUp: false,
      note: '',
      skipped: null,
      empty: [],
      tags: ['push', 'heavy'],
      sets: [
        { reps: 5, weightKg: 60 },
        { reps: 3, weightKg: 65, drop: { reps: 8 } },
      ],
      place: { gymName: 'Home', floor: 2 },
    }),
  ).toEqual([
    { label: 'Name', lines: ['Bench press'] },
    { label: 'Weight kg', lines: ['60'] },
    { label: 'Warm up', lines: ['No'] },
    { label: 'Tags', lines: ['push, heavy'] },
    { label: 'Sets', lines: ['Reps: 5, Weight kg: 60', 'Reps: 3, Weight kg: 65, Drop: (Reps: 8)'] },
    { label: 'Place', lines: ['Gym name: Home', 'Floor: 2'] },
  ]);
  expect(valueRows('bench 60')).toEqual([{ label: 'Value', lines: ['bench 60'] }]);
  expect(valueRows({})).toEqual([]);
});

test('a stalled capture request ends with an error, and a confirm warns about saved records (#381)', async () => {
  vi.useFakeTimers();
  vi.stubGlobal(
    'fetch',
    vi.fn(
      (_url: string, init: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init.signal?.addEventListener('abort', () =>
            reject(new DOMException('Aborted', 'AbortError')),
          );
        }),
    ),
  );
  const asked = expect(proposeCapture('https://ai.example.com', 'bench')).rejects.toThrow(
    'did not answer in time. Try again.',
  );
  const confirmed = expect(confirmCapture('https://ai.example.com', 'c1', ['p1'])).rejects.toThrow(
    'Some records may already be saved',
  );
  await vi.advanceTimersByTimeAsync(120_000);
  await Promise.all([asked, confirmed]);
});

test('valueLines still gives the texts home was built with (#468)', () => {
  expect(
    valueLines({ name: 'Bench press', weightKg: 60, set_count: 5, sets: [{ reps: 5 }], note: '' }),
  ).toEqual(['Name: Bench press', 'WeightKg: 60', 'Set count: 5', 'Sets: [{"reps":5}]']);
});
