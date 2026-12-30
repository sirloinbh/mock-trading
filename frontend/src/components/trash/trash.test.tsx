// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/trash/
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { useState } from 'react';
import { expect, test, vi } from 'vitest';

import { TrashList } from './trash';
import { daysLeft, keptText } from './trash-days';

const now = new Date('2026-12-10T00:00:00Z');
const items = [
  { id: 'a', label: 'Bench press', deletedAt: '2026-12-09T00:00:00Z' },
  { id: 'b', label: 'Squat', deletedAt: '2026-11-11T00:00:00Z' },
];

test('daysLeft counts the days a record is still kept and never goes below zero or above the retention', () => {
  expect(daysLeft('2026-12-09T00:00:00Z', 30, now)).toBe(29);
  expect(daysLeft('2026-11-11T00:00:00Z', 30, now)).toBe(1);
  expect(daysLeft('2026-10-01T00:00:00Z', 30, now)).toBe(0);
  expect(daysLeft('2026-12-20T00:00:00Z', 30, now)).toBe(30);
  expect(daysLeft('not a date', 30, now)).toBe(0);
  expect(keptText(0)).toBe('Last day');
  expect(keptText(1)).toBe('1 day left');
  expect(keptText(5)).toBe('5 days left');
});

test('rows show how long each record is kept, and Restore passes the item', () => {
  const onRestore = vi.fn();
  render(<TrashList items={items} now={now} onRestore={onRestore} onDeleteForever={() => {}} />);
  const list = screen.getByRole('list', { name: 'Trash' });
  expect(within(list).getByText('29 days left')).toBeInTheDocument();
  expect(within(list).getByText('1 day left')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Restore Squat' }));
  expect(onRestore).toHaveBeenCalledWith(items[1]);
});

test('Delete forever asks first and only then calls onDeleteForever', async () => {
  const onDeleteForever = vi.fn();
  render(
    <TrashList items={items} now={now} onRestore={() => {}} onDeleteForever={onDeleteForever} />,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Delete Bench press forever' }));
  expect(onDeleteForever).not.toHaveBeenCalled();
  const dialog = await screen.findByRole('dialog');
  expect(within(dialog).getByText('Delete Bench press forever?')).toBeInTheDocument();
  fireEvent.click(within(dialog).getByRole('button', { name: 'Delete forever' }));
  expect(onDeleteForever).toHaveBeenCalledWith(items[0]);
});

test('Empty trash only shows with onEmpty, asks first, and names the count', async () => {
  const { rerender } = render(
    <TrashList items={items} now={now} onRestore={() => {}} onDeleteForever={() => {}} />,
  );
  expect(screen.queryByRole('button', { name: 'Empty trash' })).toBeNull();
  const onEmpty = vi.fn();
  rerender(
    <TrashList
      items={items}
      now={now}
      onRestore={() => {}}
      onDeleteForever={() => {}}
      onEmpty={onEmpty}
    />,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Empty trash' }));
  const dialog = await screen.findByRole('dialog');
  expect(within(dialog).getByText('Delete 2 items forever?')).toBeInTheDocument();
  expect(onEmpty).not.toHaveBeenCalled();
  fireEvent.click(within(dialog).getByRole('button', { name: 'Empty trash' }));
  expect(onEmpty).toHaveBeenCalledOnce();
});

test('an empty trash says so, politely', () => {
  render(<TrashList items={[]} onRestore={() => {}} onDeleteForever={() => {}} />);
  expect(screen.getByRole('status')).toHaveTextContent('Trash is empty');
});

test('a second Restore is ignored while the first one runs', async () => {
  let finish!: () => void;
  const onRestore = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)));
  render(<TrashList items={items} now={now} onRestore={onRestore} onDeleteForever={() => {}} />);
  fireEvent.click(screen.getByRole('button', { name: 'Restore Squat' }));
  fireEvent.click(screen.getByRole('button', { name: 'Restore Bench press' }));
  expect(onRestore).toHaveBeenCalledOnce();
  finish();
  await screen.findByRole('button', { name: 'Restore Squat' });
});

test('focus returns to the button after a cancel, and to the trash after a delete (#374)', async () => {
  function Harness() {
    const [left, setLeft] = useState(items);
    return (
      <TrashList
        items={left}
        now={now}
        onRestore={() => {}}
        onDeleteForever={(item) => setLeft((all) => all.filter((one) => one.id !== item.id))}
        onEmpty={() => setLeft([])}
      />
    );
  }
  render(<Harness />);
  const ask = async (name: string, answer: string) => {
    screen.getByRole('button', { name }).focus();
    fireEvent.click(screen.getByRole('button', { name }));
    fireEvent.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: answer }),
    );
  };
  await ask('Delete Bench press forever', 'Cancel');
  await waitFor(() =>
    expect(screen.getByRole('button', { name: 'Delete Bench press forever' })).toHaveFocus(),
  );
  await ask('Empty trash', 'Cancel');
  await waitFor(() => expect(screen.getByRole('button', { name: 'Empty trash' })).toHaveFocus());
  await ask('Delete Bench press forever', 'Delete forever');
  await waitFor(() => expect(screen.getByRole('group', { name: 'Trash' })).toHaveFocus());
  await ask('Empty trash', 'Empty trash');
  expect(await screen.findByText('Trash is empty')).toBeInTheDocument();
  await waitFor(() => expect(screen.getByRole('group', { name: 'Trash' })).toHaveFocus());
});
