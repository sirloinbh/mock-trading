import { act, renderHook } from '@testing-library/react';
import { expect, test } from 'vitest';

import { useNotice } from './lib/use-notice';
import { useLoadError } from './query-reads';

const setup = () =>
  renderHook(
    ({ error }: { error: Error | null }) => {
      const notice = useNotice();
      useLoadError(error, notice, 'Could not load');
      return notice;
    },
    { initialProps: { error: null as Error | null } },
  );

test('a load error goes away when the same read works again, and a new failure shows again (#151)', () => {
  const { result, rerender } = setup();
  rerender({ error: new Error('Cannot reach the server') });
  expect(result.current.notice).toEqual({ kind: 'error', text: 'Cannot reach the server' });
  rerender({ error: null });
  expect(result.current.notice).toBeUndefined();
  rerender({ error: new Error('Cannot reach the server') });
  expect(result.current.notice?.text).toBe('Cannot reach the server');
});

test('a message of another action stays when the read works again, even with the same words (#151)', () => {
  const { result, rerender } = setup();
  rerender({ error: new Error('Cannot reach the server') });
  act(() => result.current.error('Cannot reach the server'));
  rerender({ error: null });
  expect(result.current.notice?.text).toBe('Cannot reach the server');

  act(() => result.current.status('Saved'));
  rerender({ error: null });
  expect(result.current.notice).toEqual({ kind: 'status', text: 'Saved' });
});
