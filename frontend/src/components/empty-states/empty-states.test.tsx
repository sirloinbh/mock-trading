// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/empty-states/
import { fireEvent, render, screen } from '@testing-library/react';
import { expect, test, vi } from 'vitest';

import { EmptiedState, NoFilterResults, NoResults } from './empty-states';

test('no results names the search words and clears them', () => {
  const onClear = vi.fn();
  render(<NoResults query="  bench  " onClear={onClear} />);
  expect(screen.getByRole('status')).toBeInTheDocument();
  expect(
    screen.getByRole('heading', { level: 2, name: 'No results for “bench”' }),
  ).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Clear search' }));
  expect(onClear).toHaveBeenCalledTimes(1);
});

test('no results without words is plain, long words are cut, and there is no button without a handler', () => {
  const { rerender } = render(<NoResults />);
  expect(screen.getByRole('heading', { name: 'No results' })).toBeInTheDocument();
  expect(screen.queryByRole('button')).toBeNull();
  rerender(<NoResults query={'a'.repeat(60)} />);
  expect(screen.getByRole('heading').textContent).toBe(`No results for “${'a'.repeat(40)}…”`);
});

test('no filter results names the empty list and resets the filters', () => {
  const onReset = vi.fn();
  render(<NoFilterResults subject="workouts" onReset={onReset} headingLevel="h3" />);
  expect(
    screen.getByRole('heading', { level: 3, name: 'No workouts match these filters' }),
  ).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Reset filters' }));
  expect(onReset).toHaveBeenCalledTimes(1);
});

test('the emptied state says what was removed and offers the way back', () => {
  const onUndo = vi.fn();
  render(<EmptiedState subject="workouts" onUndo={onUndo} undoLabel="Undo remove" />);
  expect(screen.getByRole('status')).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'All workouts removed' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Undo remove' }));
  expect(onUndo).toHaveBeenCalledTimes(1);
});

test('each variant marks its pattern, hides the icon from screen readers and defaults to "entries"', () => {
  const { container } = render(
    <>
      <NoResults onClear={() => {}} />
      <NoFilterResults />
      <EmptiedState />
    </>,
  );
  expect(
    [...container.querySelectorAll('[data-pattern]')].map((el) => el.getAttribute('data-pattern')),
  ).toEqual(['no-results', 'no-filter-results', 'emptied-state']);
  expect(container.querySelectorAll('[aria-hidden="true"] svg')).toHaveLength(3);
  expect(
    screen.getByRole('heading', { name: 'No entries match these filters' }),
  ).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'All entries removed' })).toBeInTheDocument();
});
