// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/goal-level/
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { expect, test, vi } from 'vitest';

import { LevelCard } from './level-card';
import { daysLeftText, levelPeriod, statusText } from './level-format';
import { LevelLadder, type LevelRow } from './level-ladder';
import { LevelResultEntry } from './level-result-entry';
import { LevelStatusBadge } from './level-status';
import { RevisionHistory } from './revision-history';
import { SubGoalList } from './sub-goal-list';

// Made-up numbers only.
const rows: LevelRow[] = [
  {
    level: 0,
    start: '2026-11-29',
    end: '2027-01-01',
    target: '100 kg',
    actual: '100 kg',
    status: 'met',
  },
  {
    level: 1,
    start: '2027-01-01',
    end: '2028-01-01',
    target: '130 kg',
    actual: '150 kg',
    status: 'over',
  },
  {
    level: 2,
    start: '2028-01-01',
    end: '2029-01-01',
    target: '145 kg',
    actual: '130 kg',
    status: 'missed',
    late: true,
  },
  { level: 3, start: '2029-01-01', end: '2030-01-01', target: '155 kg' },
];

test('status badges say over, met, partial, missed, late, or not recorded', () => {
  const { rerender } = render(<LevelStatusBadge status="over" />);
  expect(screen.getByText('Over target')).toBeInTheDocument();
  rerender(<LevelStatusBadge status="partial" late />);
  expect(screen.getByText('Partial')).toBeInTheDocument();
  expect(screen.getByText('Late')).toBeInTheDocument();
  rerender(<LevelStatusBadge />);
  expect(screen.getByText('Not recorded')).toBeInTheDocument();
  expect(statusText('missed')).toBe('Missed');
  expect(statusText(null)).toBe('Not recorded');
});

test('a level period shows the last day, not the exclusive end', () => {
  expect(levelPeriod('2027-01-01', '2028-01-01')).toBe('Jan 1, 2027 to Dec 31, 2027');
});

test('the ladder is a named ordered list with the current level marked and an anchor per level', () => {
  render(<LevelLadder label="Strength" rows={rows} currentLevel={2} />);
  const list = screen.getByRole('list', { name: 'Strength' });
  const items = within(list).getAllByRole('listitem');
  expect(items).toHaveLength(4);
  expect(items[2]).toHaveAttribute('aria-current', 'step');
  expect(items[2]).toHaveAttribute('id', 'lv2');
  expect(items[2]).toHaveTextContent('Lv2');
  expect(items[2]).toHaveTextContent('Target 145 kg · actual 130 kg');
  expect(items[2]).toHaveTextContent('Missed');
  expect(items[2]).toHaveTextContent('Late');
  expect(items[2]).toHaveTextContent('(current level)');
  expect(items[0]).toHaveTextContent('Baseline 100 kg');
  expect(items[3]).toHaveTextContent('Not recorded');
  expect(items[1]).not.toHaveAttribute('aria-current');
});

test('the level card shows the target, the real rate in words, a capped bar, the days left and linked goals', () => {
  render(
    <LevelCard
      goal="Strength"
      level={1}
      start="2027-01-01"
      end="2028-01-01"
      target="130 kg"
      actual="150 kg"
      rate={1.25}
      status="over"
      today="2027-12-01"
      links={[
        { label: 'Body fat Lv1', href: 'https://health.example.com/level#lv1', kind: 'related' },
      ]}
    />,
  );
  expect(screen.getByRole('heading', { level: 2, name: 'Lv1 · Strength' })).toBeInTheDocument();
  expect(screen.getByText('Jan 1, 2027 to Dec 31, 2027 · 31 days left')).toBeInTheDocument();
  const bar = screen.getByRole('progressbar', { name: 'Progress toward the Lv1 target' });
  expect(bar).toHaveAttribute('aria-valuenow', '100');
  expect(bar).toHaveAttribute('aria-valuetext', '125% of target');
  const link = screen.getByRole('link', { name: /Body fat Lv1/ });
  expect(link).toHaveAttribute('href', 'https://health.example.com/level#lv1');
  expect(link).toHaveTextContent('Related');
  expect(screen.getByRole('heading', { level: 3, name: 'Linked goals' })).toBeInTheDocument();
});

test('the level card without a result has an indeterminate bar and no linked goals section', () => {
  render(
    <LevelCard
      goal="Strength"
      level={3}
      start="2029-01-01"
      end="2030-01-01"
      target="155 kg"
      today="2029-03-01"
    />,
  );
  const bar = screen.getByRole('progressbar');
  expect(bar).not.toHaveAttribute('aria-valuenow');
  expect(screen.getByText('No result yet')).toBeInTheDocument();
  expect(screen.getByText('Not recorded')).toBeInTheDocument();
  expect(screen.queryByRole('region', { name: 'Linked goals' })).toBeNull();
});

test('days left counts to the exclusive end', () => {
  expect(daysLeftText('2028-01-01', '2027-12-30')).toBe('2 days left');
  expect(daysLeftText('2028-01-01', '2027-12-31')).toBe('Last day');
  expect(daysLeftText('2028-01-01', '2028-01-01')).toBe('Ended');
});

test('result entry previews the status, refuses an empty value, and submits the number and date', () => {
  const onSubmit = vi.fn();
  render(
    <LevelResultEntry
      metric="Total"
      level={2}
      unit="kg"
      today="2028-06-01"
      previewStatus={(v) => (v >= 145 ? 'met' : 'missed')}
      onSubmit={onSubmit}
    />,
  );
  expect(screen.getByRole('form', { name: 'Record a Lv2 result' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Save result' }));
  expect(onSubmit).not.toHaveBeenCalled();
  expect(screen.getByText('Enter a number.')).toBeInTheDocument();
  const input = screen.getByRole('textbox', { name: 'Total in kg' });
  expect(input).toHaveAttribute('aria-invalid', 'true');

  fireEvent.change(input, { target: { value: '120' } });
  expect(screen.getByText('Missed')).toBeInTheDocument();
  fireEvent.change(input, { target: { value: '150' } });
  expect(screen.getByText('Met')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Save result' }));
  expect(onSubmit).toHaveBeenCalledWith({ value: 150, date: '2028-06-01', level: 2 });
});

test('revision history shows old and new values and the re-plan action', () => {
  const onReplan = vi.fn();
  render(
    <RevisionHistory
      onReplan={onReplan}
      revisions={[
        {
          id: 2,
          date: '2028-04-01',
          version: 3,
          level: null,
          field: 'Final value',
          from: '200 kg',
          to: '210 kg',
          reason: 'Ahead of plan',
        },
        {
          id: 1,
          date: '2028-01-05',
          version: 2,
          level: 3,
          field: 'Target',
          from: '155 kg',
          to: '160 kg',
          reason: 'Re-plan after Lv2',
        },
      ]}
    />,
  );
  const region = screen.getByRole('region', { name: 'Plan changes' });
  const items = within(region).getAllByRole('listitem');
  expect(items[0]).toHaveTextContent('Whole goal · Final value');
  expect(items[0]).toHaveTextContent('200 kg');
  expect(items[0]).toHaveTextContent('changed to 210 kg');
  expect(items[1]).toHaveTextContent('Lv3 · Target');
  expect(items[1]).toHaveTextContent('Jan 5, 2028 · version 2');
  fireEvent.click(screen.getByRole('button', { name: 'Re-plan from the latest result' }));
  expect(onReplan).toHaveBeenCalledOnce();
});

test('revision history without changes says it is the original plan and has no action without onReplan', () => {
  render(<RevisionHistory revisions={[]} />);
  expect(
    screen.getByText('No changes yet. This is the original plan (version 1).'),
  ).toBeInTheDocument();
  expect(screen.queryByRole('button')).toBeNull();
});

test('sub-goals are grouped, counted, toggled by their label, and show measured targets', () => {
  const onToggle = vi.fn();
  render(
    <SubGoalList
      onToggle={onToggle}
      groups={[
        {
          key: 'plan1',
          title: 'Plan 1',
          goals: [
            { id: 'a', title: 'Squat 3 times a week', done: true },
            {
              id: 'b',
              title: 'Total 115 kg',
              done: false,
              target: '115 kg',
              actual: '110 kg',
              status: 'partial',
            },
          ],
        },
        { key: 'review1', title: 'Review week 1', goals: [] },
      ]}
    />,
  );
  const plan = screen.getByRole('region', { name: 'Plan 1' });
  expect(plan).toHaveTextContent('1 of 2 done');
  expect(within(plan).getByRole('checkbox', { name: 'Squat 3 times a week' })).toBeChecked();
  expect(plan).toHaveTextContent('Target 115 kg · actual 110 kg');
  expect(within(plan).getByText('Partial')).toBeInTheDocument();
  fireEvent.click(within(plan).getByText('Total 115 kg'));
  expect(onToggle).toHaveBeenCalledWith('b', true);
  expect(screen.getByRole('region', { name: 'Review week 1' })).toHaveTextContent(
    'No sub-goals yet.',
  );
});

test('without onToggle the sub-goals are read-only', () => {
  render(
    <SubGoalList
      groups={[{ key: 'p', title: 'Plan 2', goals: [{ id: 1, title: 'Read', done: false }] }]}
    />,
  );
  expect(screen.getByRole('checkbox', { name: 'Read' })).toBeDisabled();
});

test('LevelResultEntry refuses typed values the pickers do not offer (#360)', () => {
  const onSubmit = vi.fn();
  render(
    <LevelResultEntry
      metric="Total"
      level={2}
      unit="kg"
      min={10}
      today="2028-06-01"
      onSubmit={onSubmit}
    />,
  );
  const value = screen.getByRole('textbox', { name: 'Total in kg' });
  const date = screen.getByRole('textbox', { name: 'Measured on' });
  const save = () => fireEvent.click(screen.getByRole('button', { name: 'Save result' }));

  fireEvent.change(value, { target: { value: '0x10' } });
  save();
  expect(screen.getByText('Enter a number.')).toBeInTheDocument();
  fireEvent.change(value, { target: { value: '9' } });
  save();
  expect(screen.getByText('Enter 10 or more.')).toBeInTheDocument();
  fireEvent.change(value, { target: { value: '10' } });
  fireEvent.change(date, { target: { value: '2028-06-02' } });
  save();
  expect(screen.getByText('Enter today or an earlier date.')).toBeInTheDocument();
  expect(date).toHaveAttribute('aria-invalid', 'true');
  expect(onSubmit).not.toHaveBeenCalled();

  fireEvent.change(date, { target: { value: '2028-05-31' } });
  save();
  expect(onSubmit).toHaveBeenCalledExactlyOnceWith({
    value: 10,
    date: '2028-05-31',
    level: 2,
  });
});

const entryLevels = [
  { level: 0, start: '2026-11-29', end: '2027-01-01' },
  { level: 1, start: '2027-01-01', end: '2028-01-01' },
  { level: 2, start: '2028-01-01', end: '2029-01-01' },
];

test('the measured day has a visible label that names the field once (#454)', () => {
  render(
    <LevelResultEntry metric="Total" level={1} unit="kg" onSubmit={vi.fn()} today="2026-11-20" />,
  );
  const date = screen.getByRole('textbox', { name: 'Measured on' });
  expect(screen.getByText('Measured on')).toHaveAttribute('for', date.id);
});

test('the level follows the measured day until one is chosen, and a saved form starts again (#424)', async () => {
  const onSubmit = vi.fn(() => Promise.resolve());
  const previewStatus = vi.fn(() => 'met' as const);
  render(
    <LevelResultEntry
      metric="Total"
      level={2}
      levels={entryLevels}
      unit="kg"
      today="2028-01-01"
      previewStatus={previewStatus}
      onSubmit={onSubmit}
    />,
  );
  const value = screen.getByRole('textbox', { name: 'Total in kg' });
  const date = screen.getByRole('textbox', { name: 'Measured on' });
  const level = screen.getByRole('combobox', { name: 'For level' });
  const save = () => fireEvent.click(screen.getByRole('button', { name: 'Save result' }));

  expect(level).toHaveValue('2');
  fireEvent.change(date, { target: { value: '2027-12-31' } });
  expect(level).toHaveValue('1');
  fireEvent.change(date, { target: { value: '2026-01-01' } });
  expect(level).toHaveValue('0');

  fireEvent.change(level, { target: { value: '1' } });
  fireEvent.change(date, { target: { value: '2028-01-01' } });
  expect(level).toHaveValue('1');
  fireEvent.change(value, { target: { value: '150' } });
  expect(previewStatus).toHaveBeenLastCalledWith(150, 1);
  save();
  expect(onSubmit).toHaveBeenCalledExactlyOnceWith({ value: 150, date: '2028-01-01', level: 1 });
  await waitFor(() => expect(value).toHaveValue(''));
  expect(level).toHaveValue('2');
});

test('a failed save keeps what was typed (#424)', async () => {
  const saving = Promise.reject(new Error('offline'));
  render(
    <LevelResultEntry
      metric="Total"
      level={2}
      unit="kg"
      today="2028-06-01"
      onSubmit={() => saving}
    />,
  );
  const value = screen.getByRole('textbox', { name: 'Total in kg' });
  fireEvent.change(value, { target: { value: '150' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save result' }));
  await act(() => saving.catch(() => {}));
  expect(value).toHaveValue('150');
});

test('while a save runs, the pressed button keeps focus and a second press does nothing (#424)', () => {
  const onSubmit = vi.fn();
  const onReplan = vi.fn();
  const view = (busy: boolean) => (
    <>
      <LevelResultEntry metric="Total" level={2} unit="kg" busy={busy} onSubmit={onSubmit} />
      <RevisionHistory revisions={[]} busy={busy} onReplan={onReplan} />
    </>
  );
  const { rerender } = render(view(false));
  fireEvent.change(screen.getByRole('textbox', { name: 'Total in kg' }), {
    target: { value: '150' },
  });
  for (const name of [/Save result/, /Re-plan/]) {
    rerender(view(false));
    screen.getByRole('button', { name }).focus();
    rerender(view(true));
    expect(screen.getByRole('button', { name })).toHaveFocus();
    fireEvent.click(screen.getByRole('button', { name }));
  }
  fireEvent.submit(screen.getByRole('form'));
  expect(onSubmit).not.toHaveBeenCalled();
  expect(onReplan).not.toHaveBeenCalled();
});

test('sub-goal rows have edit and delete buttons named after the goal, only when asked for (#424)', () => {
  const groups = [
    { key: 'p', title: 'Plan 1', goals: [{ id: 'a', title: 'Squat 3 times a week', done: false }] },
  ];
  const onEdit = vi.fn();
  const onDelete = vi.fn();
  const { rerender } = render(<SubGoalList groups={groups} />);
  expect(screen.queryByRole('button')).toBeNull();
  rerender(<SubGoalList groups={groups} onEdit={onEdit} onDelete={onDelete} />);
  fireEvent.click(screen.getByRole('button', { name: 'Edit Squat 3 times a week' }));
  fireEvent.click(screen.getByRole('button', { name: 'Delete Squat 3 times a week' }));
  expect(onEdit).toHaveBeenCalledExactlyOnceWith('a');
  expect(onDelete).toHaveBeenCalledExactlyOnceWith('a');
});
