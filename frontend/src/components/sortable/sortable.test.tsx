// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/sortable/
import { act, fireEvent, render, screen } from '@testing-library/react';
import * as React from 'react';
import { afterEach, expect, test, vi } from 'vitest';

import type { Column } from './move';
import { KanbanBoard, SortableList } from './sortable';

type Task = { id: string; name: string };
const task = (id: string): Task => ({ id, name: `Task ${id}` });

function List({
  initial = ['a', 'b', 'c'],
  onChange,
}: {
  initial?: string[];
  onChange?: (ids: string[]) => void;
}) {
  const [items, setItems] = React.useState(initial.map(task));
  return (
    <SortableList
      label="Tasks"
      items={items}
      getId={(t) => t.id}
      getLabel={(t) => t.name}
      renderItem={(t) => t.name}
      onChange={(next) => {
        setItems(next);
        onChange?.(next.map((t) => t.id));
      }}
    />
  );
}

function Board({ onChange }: { onChange?: (cols: Column<Task>[]) => void }) {
  const [columns, setColumns] = React.useState<Column<Task>[]>([
    { id: 'todo', title: 'To do', items: ['a', 'b'].map(task) },
    { id: 'doing', title: 'Doing', items: ['c'].map(task) },
    { id: 'done', title: 'Done', items: [] },
  ]);
  return (
    <KanbanBoard
      columns={columns}
      getId={(t) => t.id}
      getLabel={(t) => t.name}
      renderCard={(t) => t.name}
      onChange={(next) => {
        setColumns(next);
        onChange?.(next);
      }}
    />
  );
}

const names = () =>
  screen
    .getAllByRole('listitem')
    .filter((li) => li.dataset['itemId'])
    .map((li) => li.dataset['itemId']);
const grip = (name: string) => screen.getByRole('button', { name: `Reorder ${name}` });
const key = (el: HTMLElement, k: string) => fireEvent.keyDown(el, { key: k });
const status = () => screen.getByRole('status').textContent;

afterEach(() => vi.restoreAllMocks());

test('the list has a name, a grip per item and one help text for all grips', () => {
  render(<List />);
  expect(screen.getByRole('list', { name: 'Tasks' })).toBeInTheDocument();
  expect(screen.getAllByRole('button')).toHaveLength(3);
  expect(grip('Task a')).toHaveAttribute('aria-pressed', 'false');
  const help = document.getElementById(grip('Task a').getAttribute('aria-describedby') as string);
  expect(help).toHaveTextContent('Press Space to pick up');
  expect(grip('Task b').getAttribute('aria-describedby')).toBe(
    grip('Task a').getAttribute('aria-describedby'),
  );
});

test('the grip is 44px tall and 48px on touch, and shows the grab cursor', () => {
  render(<List />);
  expect(grip('Task a')).toHaveClass(
    'size-11',
    'pointer-coarse:size-12',
    'cursor-grab',
    'touch-none',
  );
});

test('Space picks an item up, the arrow keys move it, Space drops it, and each step is announced', () => {
  const onChange = vi.fn();
  render(<List onChange={onChange} />);
  const g = grip('Task a');
  key(g, ' ');
  expect(g).toHaveAttribute('aria-pressed', 'true');
  expect(status()).toBe('Picked up Task a, position 1 of 3.');
  key(g, 'ArrowDown');
  expect(names()).toEqual(['b', 'a', 'c']);
  expect(status()).toBe('Moved Task a, position 2 of 3.');
  key(g, 'ArrowDown');
  key(g, 'ArrowDown');
  expect(names()).toEqual(['b', 'c', 'a']);
  key(g, 'ArrowUp');
  expect(names()).toEqual(['b', 'a', 'c']);
  expect(onChange).not.toHaveBeenCalled();
  key(g, ' ');
  expect(grip('Task a')).toHaveAttribute('aria-pressed', 'false');
  expect(status()).toBe('Dropped Task a, position 2 of 3.');
  expect(onChange.mock.calls).toEqual([[['b', 'a', 'c']]]);
});

test('arrow keys do nothing before pick-up, and Left and Right do nothing in a plain list', () => {
  render(<List />);
  key(grip('Task a'), 'ArrowDown');
  expect(names()).toEqual(['a', 'b', 'c']);
  key(grip('Task a'), 'Enter');
  key(grip('Task a'), 'ArrowRight');
  expect(names()).toEqual(['a', 'b', 'c']);
});

test('Escape puts the item back where it was, without a change', () => {
  const onChange = vi.fn();
  render(<List onChange={onChange} />);
  const g = grip('Task a');
  key(g, 'Enter');
  key(g, 'ArrowDown');
  key(g, 'ArrowDown');
  expect(names()).toEqual(['b', 'c', 'a']);
  key(g, 'Escape');
  expect(names()).toEqual(['a', 'b', 'c']);
  expect(status()).toBe('Cancelled, back to Task a, position 1 of 3.');
  expect(onChange).not.toHaveBeenCalled();
  expect(grip('Task a')).toHaveAttribute('aria-pressed', 'false');
});

test('an item at the end cannot be moved past it', () => {
  render(<List />);
  const g = grip('Task c');
  key(g, ' ');
  key(g, 'ArrowDown');
  expect(names()).toEqual(['a', 'b', 'c']);
});

test('leaving a picked-up grip, to a control or to nothing, drops the item where it is', () => {
  const onChange = vi.fn();
  render(<List onChange={onChange} />);
  act(() => grip('Task a').focus());
  key(grip('Task a'), ' ');
  key(grip('Task a'), 'ArrowDown');
  act(() => grip('Task c').focus());
  expect(grip('Task a')).toHaveAttribute('aria-pressed', 'false');
  expect(grip('Task c')).toHaveFocus();
  expect(onChange.mock.calls).toEqual([[['b', 'a', 'c']]]);

  key(grip('Task c'), ' ');
  key(grip('Task c'), 'ArrowUp');
  act(() => grip('Task c').blur());
  expect(onChange.mock.calls).toEqual([[['b', 'a', 'c']], [['b', 'c', 'a']]]);
});

test('a window that loses focus keeps the item picked up', () => {
  const onChange = vi.fn();
  render(<List onChange={onChange} />);
  const g = grip('Task a');
  act(() => g.focus());
  key(g, ' ');
  key(g, 'ArrowDown');
  // The browser fires blur but the grip stays the active element.
  fireEvent.blur(g);
  expect(grip('Task a')).toHaveAttribute('aria-pressed', 'true');
  expect(onChange).not.toHaveBeenCalled();
});

test('starting a pointer drag drops an open keyboard move first', () => {
  const onChange = vi.fn();
  render(<List onChange={onChange} />);
  key(grip('Task a'), ' ');
  key(grip('Task a'), 'ArrowDown');
  fireEvent.pointerDown(grip('Task c'), { button: 0, pointerId: 1 });
  act(() => {
    window.dispatchEvent(new MouseEvent('pointerup'));
  });
  expect(onChange.mock.calls).toEqual([[['b', 'a', 'c']]]);
  expect(names()).toEqual(['b', 'a', 'c']);
});

function rows(top: Record<string, number>, left = 0) {
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
    this: HTMLElement,
  ) {
    const id = this.dataset['itemId'];
    if (id !== undefined)
      return { top: top[id] ?? 0, height: 40, left, right: left + 100 } as DOMRect;
    const column = this.dataset['column'];
    if (column !== undefined)
      return {
        top: 0,
        height: 500,
        left: column === 'doing' ? 200 : column === 'done' ? 400 : 0,
        right: column === 'doing' ? 300 : column === 'done' ? 500 : 100,
      } as DOMRect;
    return { top: 0, height: 0, left: 0, right: 0 } as DOMRect;
  });
}

test('dragging a grip down reorders live and commits once on release', () => {
  const onChange = vi.fn();
  rows({ a: 0, b: 50, c: 100 });
  render(<List onChange={onChange} />);
  fireEvent.pointerDown(grip('Task a'), { button: 0, pointerId: 1, clientX: 10, clientY: 20 });
  expect(grip('Task a')).toHaveAttribute('aria-pressed', 'true');
  act(() => {
    window.dispatchEvent(new MouseEvent('pointermove', { clientX: 10, clientY: 135 }));
  });
  expect(names()).toEqual(['b', 'c', 'a']);
  expect(onChange).not.toHaveBeenCalled();
  act(() => {
    window.dispatchEvent(new MouseEvent('pointerup'));
  });
  expect(onChange).toHaveBeenCalledTimes(1);
  expect(onChange).toHaveBeenCalledWith(['b', 'c', 'a']);
  expect(grip('Task a')).toHaveAttribute('aria-pressed', 'false');
});

test('Escape during a pointer drag cancels it, and moving on or releasing changes nothing (#358)', () => {
  const onChange = vi.fn();
  rows({ a: 0, b: 50, c: 100 });
  render(<List onChange={onChange} />);
  const move = (clientY: number) =>
    act(() => {
      window.dispatchEvent(new MouseEvent('pointermove', { clientX: 10, clientY }));
    });
  fireEvent.pointerDown(grip('Task a'), { button: 0, pointerId: 1, clientX: 10, clientY: 20 });
  move(135);
  expect(names()).toEqual(['b', 'c', 'a']);
  key(grip('Task a'), 'Escape');
  expect(names()).toEqual(['a', 'b', 'c']);
  expect(status()).toBe('Cancelled, back to Task a, position 1 of 3.');
  move(140);
  act(() => {
    window.dispatchEvent(new MouseEvent('pointerup'));
  });
  expect(names()).toEqual(['a', 'b', 'c']);
  expect(onChange).not.toHaveBeenCalled();
});

test('a drag that ends where it started, or is cancelled, changes nothing', () => {
  const onChange = vi.fn();
  rows({ a: 0, b: 50, c: 100 });
  render(<List onChange={onChange} />);
  fireEvent.pointerDown(grip('Task a'), { button: 0, pointerId: 1 });
  act(() => {
    window.dispatchEvent(new MouseEvent('pointerup'));
  });
  fireEvent.pointerDown(grip('Task a'), { button: 0, pointerId: 1 });
  act(() => {
    window.dispatchEvent(new MouseEvent('pointermove', { clientY: 135 }));
    window.dispatchEvent(new Event('pointercancel'));
  });
  expect(onChange).not.toHaveBeenCalled();
  expect(names()).toEqual(['a', 'b', 'c']);
});

test('only the primary button starts a drag', () => {
  render(<List />);
  fireEvent.pointerDown(grip('Task a'), { button: 2 });
  expect(grip('Task a')).toHaveAttribute('aria-pressed', 'false');
});

test('the board names each column with its count and shows an empty column', () => {
  render(<Board />);
  expect(screen.getByRole('heading', { level: 3, name: /To do/ })).toHaveTextContent('To do (2)');
  expect(screen.getByRole('heading', { name: /Done/ })).toHaveTextContent('Done (0)');
  expect(screen.getByText('Nothing here')).toBeInTheDocument();
  expect(screen.getAllByRole('region')).toHaveLength(3);
});

const ids = (columns: Column<Task>[] | undefined) => columns?.map((c) => c.items.map((t) => t.id));

test('a card moved over several columns by keyboard is reported once, on drop, and the grip keeps focus (#390)', () => {
  const onChange = vi.fn<(columns: Column<Task>[]) => void>();
  render(<Board onChange={onChange} />);
  act(() => grip('Task a').focus());
  key(grip('Task a'), ' ');
  key(grip('Task a'), 'ArrowRight');
  expect(status()).toBe('Moved Task a, position 1 of 2 in Doing.');
  expect(grip('Task a')).toHaveFocus();
  key(grip('Task a'), 'ArrowRight');
  key(grip('Task a'), 'ArrowRight');
  expect(status()).toBe('Moved Task a, position 1 of 1 in Done.');
  expect(onChange).not.toHaveBeenCalled();
  key(grip('Task a'), 'Enter');
  expect(onChange).toHaveBeenCalledTimes(1);
  expect(ids(onChange.mock.calls[0]?.[0])).toEqual([['b'], ['c'], ['a']]);
  expect(status()).toBe('Dropped Task a, position 1 of 1 in Done.');
  expect(grip('Task a')).toHaveFocus();
});

test('Escape after moving over columns puts the card back without a change (#390)', () => {
  const onChange = vi.fn<(columns: Column<Task>[]) => void>();
  render(<Board onChange={onChange} />);
  act(() => grip('Task a').focus());
  key(grip('Task a'), ' ');
  key(grip('Task a'), 'ArrowRight');
  key(grip('Task a'), 'ArrowRight');
  key(grip('Task a'), 'Escape');
  expect(onChange).not.toHaveBeenCalled();
  expect(names()).toEqual(['a', 'b', 'c']);
  expect(status()).toBe('Cancelled, back to Task a, position 1 of 2 in To do.');
  expect(grip('Task a')).toHaveFocus();
});

test('dragging a card over another column moves it there on release', () => {
  const onChange = vi.fn();
  rows({ a: 0, b: 50, c: 0 });
  render(<Board onChange={onChange} />);
  fireEvent.pointerDown(grip('Task a'), { button: 0, pointerId: 1 });
  act(() => {
    window.dispatchEvent(new MouseEvent('pointermove', { clientX: 250, clientY: 60 }));
  });
  act(() => {
    window.dispatchEvent(new MouseEvent('pointerup'));
  });
  const result = onChange.mock.calls.at(-1)?.[0] as Column<Task>[];
  expect(result.map((c) => c.items.map((t) => t.id))).toEqual([['b'], ['c', 'a'], []]);
  expect(status()).toBe('Dropped Task a, position 2 of 2 in Doing.');
});

test('dragging into an empty column drops the card there', () => {
  const onChange = vi.fn();
  rows({ a: 0, b: 50, c: 0 });
  render(<Board onChange={onChange} />);
  fireEvent.pointerDown(grip('Task c'), { button: 0, pointerId: 1 });
  act(() => {
    window.dispatchEvent(new MouseEvent('pointermove', { clientX: 450, clientY: 10 }));
  });
  act(() => {
    window.dispatchEvent(new MouseEvent('pointerup'));
  });
  expect(
    (onChange.mock.calls.at(-1)?.[0] as Column<Task>[]).map((c) => c.items.map((t) => t.id)),
  ).toEqual([['a', 'b'], [], ['c']]);
});

test('every text of the board can be set by the app (#391)', () => {
  const a = task('a');
  render(
    <KanbanBoard
      columns={[
        { id: 'todo', title: 'A faire', items: [a] },
        { id: 'done', title: 'Fini', items: [] },
      ]}
      getId={(t) => t.id}
      getLabel={(t) => t.name}
      renderCard={(t) => t.name}
      onChange={() => {}}
      emptyText="Rien"
      labels={{
        help: 'Espace pour prendre',
        grip: (item) => `Ranger ${item}`,
        announce: ({ step, item, position, count, column }) =>
          [step, item, position, count, column].join(' '),
      }}
    />,
  );
  const button = screen.getByRole('button', { name: 'Ranger Task a' });
  expect(button).toHaveAccessibleDescription('Espace pour prendre');
  key(button, ' ');
  expect(status()).toBe('picked Task a 1 1 A faire');
  key(button, 'ArrowRight');
  expect(status()).toBe('moved Task a 1 1 Fini');
  key(screen.getByRole('button', { name: 'Ranger Task a' }), 'Escape');
  expect(status()).toBe('cancelled Task a 1 1 A faire');
});
