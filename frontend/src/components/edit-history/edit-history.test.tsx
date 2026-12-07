// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/edit-history/
import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, test, vi } from 'vitest';

import { EditConflictNotice } from './edit-conflict-notice';
import { type TextVersion, VersionHistory } from './version-history';

const versions: TextVersion[] = [
  { id: 'v3', at: 'Dec 6, 14:30', summary: 'Added the evening section' },
  { id: 'v2', at: 'Dec 5, 09:10' },
  { id: 'v1', at: 'Dec 1, 21:00', summary: 'First draft' },
];

test('the newest version is marked current and every other row can be restored by name', () => {
  const onRestore = vi.fn();
  render(<VersionHistory versions={versions} onRestore={onRestore} />);
  const list = screen.getByRole('list');
  expect(within(list).getAllByRole('listitem')).toHaveLength(3);
  expect(screen.getByText('Current version')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Restore version from Dec 6, 14:30' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Restore version from Dec 5, 09:10' }));
  expect(onRestore).toHaveBeenCalledWith(versions[1]);
  expect(screen.getByText('First draft')).toBeInTheDocument();
});

test('currentId moves the mark, onView adds View, and busyId disables that restore', () => {
  const onView = vi.fn();
  render(
    <VersionHistory
      versions={versions}
      currentId="v2"
      onRestore={() => {}}
      onView={onView}
      busyId="v1"
    />,
  );
  const currentRow = screen.getAllByRole('listitem')[1];
  if (!currentRow) throw new Error('expected a second version row');
  expect(within(currentRow).getByText('Current version')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'View version from Dec 1, 21:00' }));
  expect(onView).toHaveBeenCalledWith(versions[2]);
  expect(screen.getByRole('button', { name: 'Restore version from Dec 1, 21:00' })).toBeDisabled();
});

test('no versions says so', () => {
  render(<VersionHistory versions={[]} onRestore={() => {}} />);
  expect(screen.getByText('No earlier versions yet.')).toBeInTheDocument();
  expect(screen.queryByRole('list')).toBeNull();
});

test('the conflict notice is an alert that offers both choices and does nothing by itself', () => {
  const onLoadTheirs = vi.fn();
  const onKeepMine = vi.fn();
  render(
    <EditConflictNotice changedAt="14:30" onLoadTheirs={onLoadTheirs} onKeepMine={onKeepMine} />,
  );
  expect(screen.getByRole('alert')).toHaveTextContent(
    'This was changed somewhere else at 14:30, after you opened it. Your edit has not been saved.',
  );
  expect(onLoadTheirs).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Load their version' }));
  expect(onLoadTheirs).toHaveBeenCalledOnce();
  fireEvent.click(screen.getByRole('button', { name: 'Keep mine and overwrite' }));
  expect(onKeepMine).toHaveBeenCalledOnce();
});

test('the conflict notice works without a time and disables both buttons while busy', () => {
  render(<EditConflictNotice onLoadTheirs={() => {}} onKeepMine={() => {}} busy />);
  expect(screen.getByRole('alert')).toHaveTextContent(
    'This was changed somewhere else after you opened it.',
  );
  expect(screen.getByRole('button', { name: 'Load their version' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Keep mine and overwrite' })).toBeDisabled();
});
