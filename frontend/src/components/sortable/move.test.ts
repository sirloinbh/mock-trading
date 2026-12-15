// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/sortable/
import { expect, test } from 'vitest';

import {
  columnFromPoint,
  findItem,
  indexFromPoint,
  moveBetween,
  moveItem,
  sameOrder,
} from './move';

const id = (s: string) => s;
const board = () => [
  { id: 'todo', title: 'To do', items: ['a', 'b', 'c'] },
  { id: 'doing', title: 'Doing', items: ['d'] },
  { id: 'done', title: 'Done', items: [] as string[] },
];

test('moveItem moves one item, clamps the target and never changes its input', () => {
  const list = ['a', 'b', 'c'];
  expect(moveItem(list, 0, 2)).toEqual(['b', 'c', 'a']);
  expect(moveItem(list, 2, 0)).toEqual(['c', 'a', 'b']);
  expect(moveItem(list, 1, 99)).toEqual(['a', 'c', 'b']);
  expect(moveItem(list, 1, -5)).toEqual(['b', 'a', 'c']);
  expect(moveItem(list, 7, 0)).toEqual(['a', 'b', 'c']);
  expect(list).toEqual(['a', 'b', 'c']);
});

test('findItem finds the column and index, or null', () => {
  expect(findItem(board(), 'd', id)).toEqual({ column: 1, index: 0 });
  expect(findItem(board(), 'c', id)).toEqual({ column: 0, index: 2 });
  expect(findItem(board(), 'zzz', id)).toBeNull();
});

test('moveBetween moves inside a column, into another column and into an empty one', () => {
  expect(moveBetween(board(), { column: 0, index: 0 }, { column: 0, index: 2 })[0]?.items).toEqual([
    'b',
    'c',
    'a',
  ]);
  const across = moveBetween(board(), { column: 0, index: 1 }, { column: 1, index: 0 });
  expect(across.map((c) => c.items)).toEqual([['a', 'c'], ['b', 'd'], []]);
  const empty = moveBetween(board(), { column: 1, index: 0 }, { column: 2, index: 5 });
  expect(empty.map((c) => c.items)).toEqual([['a', 'b', 'c'], [], ['d']]);
  expect(across.map((c) => c.title)).toEqual(['To do', 'Doing', 'Done']);
});

test('moveBetween does not change its input and ignores a bad source', () => {
  const input = board();
  moveBetween(input, { column: 0, index: 0 }, { column: 1, index: 0 });
  expect(input[0]?.items).toEqual(['a', 'b', 'c']);
  expect(moveBetween(input, { column: 5, index: 0 }, { column: 0, index: 0 })).toEqual(input);
});

test('sameOrder compares ids and order across columns', () => {
  expect(sameOrder(board(), board(), id)).toBe(true);
  expect(
    sameOrder(board(), moveBetween(board(), { column: 0, index: 0 }, { column: 0, index: 1 }), id),
  ).toBe(false);
  expect(sameOrder(board(), board().slice(1), id)).toBe(false);
});

test('indexFromPoint counts the rows whose middle is above the pointer', () => {
  const rows = [
    { top: 0, height: 40 },
    { top: 50, height: 40 },
    { top: 100, height: 40 },
  ];
  expect(indexFromPoint(rows, -10)).toBe(0);
  expect(indexFromPoint(rows, 30)).toBe(1);
  expect(indexFromPoint(rows, 75)).toBe(2);
  expect(indexFromPoint(rows, 500)).toBe(3);
  expect(indexFromPoint([], 10)).toBe(0);
});

test('columnFromPoint picks the column under the pointer or the nearest one', () => {
  const cols = [
    { left: 0, right: 100 },
    { left: 110, right: 210 },
    { left: 220, right: 320 },
  ];
  expect(columnFromPoint(cols, 50)).toBe(0);
  expect(columnFromPoint(cols, 160)).toBe(1);
  expect(columnFromPoint(cols, 105)).toBe(0);
  expect(columnFromPoint(cols, 900)).toBe(2);
  expect(columnFromPoint(cols, -50)).toBe(0);
  expect(columnFromPoint([], 5)).toBe(0);
});

test('columnFromPoint tells stacked columns apart by y', () => {
  const stacked = [
    { left: 0, right: 300, top: 0, bottom: 100 },
    { left: 0, right: 300, top: 110, bottom: 210 },
    { left: 0, right: 300, top: 220, bottom: 320 },
  ];
  expect(columnFromPoint(stacked, 150, 50)).toBe(0);
  expect(columnFromPoint(stacked, 150, 150)).toBe(1);
  expect(columnFromPoint(stacked, 150, 300)).toBe(2);
  expect(columnFromPoint(stacked, 150, 900)).toBe(2);
  const side = [
    { left: 0, right: 100, top: 0, bottom: 100 },
    { left: 110, right: 210, top: 0, bottom: 100 },
  ];
  expect(columnFromPoint(side, 160, 500)).toBe(1);
});
