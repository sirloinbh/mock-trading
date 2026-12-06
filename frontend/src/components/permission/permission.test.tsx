// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/permission/
import { act, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';

import { PermissionPriming } from './permission-priming';
import { PermissionRecovery } from './permission-recovery';
import { useNotificationPermission } from './use-notification-permission';

afterEach(() => vi.unstubAllGlobals());

test('priming explains first and only the button asks', () => {
  const allow = vi.fn();
  const dismiss = vi.fn();
  render(
    <PermissionPriming
      reason="Get the briefing when it is ready."
      benefits={['The morning briefing at 07:30']}
      onAllow={allow}
      onDismiss={dismiss}
    />,
  );
  expect(screen.getByRole('region', { name: 'Turn on notifications?' })).toBeInTheDocument();
  expect(screen.getByText('The morning briefing at 07:30')).toBeInTheDocument();
  expect(allow).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Turn on' }));
  expect(allow).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByRole('button', { name: 'Not now' }));
  expect(dismiss).toHaveBeenCalledTimes(1);
});

test('priming locks both buttons while the request is open', () => {
  render(<PermissionPriming reason="r" onAllow={() => {}} onDismiss={() => {}} busy />);
  expect(screen.getByRole('button', { name: 'Turn on' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Not now' })).toBeDisabled();
});

test('recovery lists the steps in order and says what stays off', () => {
  const again = vi.fn();
  render(
    <PermissionRecovery consequence="The briefing will not be pushed." onCheckAgain={again} />,
  );
  expect(screen.getByText('The briefing will not be pushed.')).toBeInTheDocument();
  expect(screen.getAllByRole('listitem')).toHaveLength(3);
  fireEvent.click(screen.getByRole('button', { name: 'Check again' }));
  expect(again).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole('button', { name: 'Dismiss' })).not.toBeInTheDocument();
});

test('recovery shows Dismiss only when the app handles it and can show custom steps', () => {
  const dismiss = vi.fn();
  render(
    <PermissionRecovery
      consequence="c"
      steps={['Step A']}
      onCheckAgain={() => {}}
      onDismiss={dismiss}
      checking
    />,
  );
  expect(screen.getAllByRole('listitem')).toHaveLength(1);
  expect(screen.getByRole('button', { name: 'Check again' })).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
  expect(dismiss).toHaveBeenCalledTimes(1);
});

test('the hook reads the permission, follows focus and requests on demand', async () => {
  const fake = { permission: 'default', requestPermission: vi.fn(() => Promise.resolve('denied')) };
  vi.stubGlobal('Notification', fake);
  const { result } = renderHook(() => useNotificationPermission());
  expect(result.current.state).toBe('default');
  fake.permission = 'granted';
  await act(() => {
    window.dispatchEvent(new Event('focus'));
    return Promise.resolve();
  });
  expect(result.current.state).toBe('granted');
  await act(async () => {
    await expect(result.current.request()).resolves.toBe('denied');
  });
  expect(result.current.state).toBe('denied');
});

test('the hook says unsupported when there is no Notification API', () => {
  vi.stubGlobal('Notification', undefined);
  const { result } = renderHook(() => useNotificationPermission());
  expect(result.current.state).toBe('unsupported');
});
