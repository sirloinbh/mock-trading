// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/table/
import { expect, test } from 'vitest';

import { filterRows, nextSort, pageCount, pageRows, sortRows } from './data-table-model';

const rows = [
  { name: 'pear', n: 3 },
  { name: 'Apple', n: 10 },
  { name: 'fig', n: null },
  { name: 'apple pie', n: 2 },
];

test('nextSort goes ascending, descending, then back to the original order', () => {
  const asc = nextSort(null, 'a');
  expect(asc).toEqual({ id: 'a', direction: 'asc' });
  const desc = nextSort(asc, 'a');
  expect(desc).toEqual({ id: 'a', direction: 'desc' });
  expect(nextSort(desc, 'a')).toBeNull();
  expect(nextSort(desc, 'b')).toEqual({ id: 'b', direction: 'asc' });
});

test('sortRows sorts text without regard to case and numbers by size, with empty values last both ways', () => {
  expect(sortRows(rows, (r) => r.name, 'asc').map((r) => r.name)).toEqual([
    'Apple',
    'apple pie',
    'fig',
    'pear',
  ]);
  expect(sortRows(rows, (r) => r.n, 'asc').map((r) => r.n)).toEqual([2, 3, 10, null]);
  expect(sortRows(rows, (r) => r.n, 'desc').map((r) => r.n)).toEqual([10, 3, 2, null]);
  expect(rows[0]?.name).toBe('pear');
});

test('sortRows keeps equal values in their original order', () => {
  const same = [
    { k: 'x', i: 1 },
    { k: 'x', i: 2 },
    { k: 'x', i: 3 },
  ];
  expect(sortRows(same, (r) => r.k, 'desc').map((r) => r.i)).toEqual([1, 2, 3]);
});

test('filterRows needs every word somewhere in the row and ignores case', () => {
  const by = [(r: (typeof rows)[number]) => r.name, (r: (typeof rows)[number]) => r.n];
  expect(filterRows(rows, '', by)).toBe(rows);
  expect(filterRows(rows, 'APPLE', by).map((r) => r.name)).toEqual(['Apple', 'apple pie']);
  expect(filterRows(rows, 'apple 10', by).map((r) => r.name)).toEqual(['Apple']);
  expect(filterRows(rows, 'zzz', by)).toEqual([]);
});

test('paging keeps the page in range and zero means one page', () => {
  expect(pageCount(0, 10)).toBe(1);
  expect(pageCount(25, 10)).toBe(3);
  expect(pageCount(25, 0)).toBe(1);
  const list = Array.from({ length: 25 }, (_, i) => i);
  expect(pageRows(list, 3, 10)).toEqual([20, 21, 22, 23, 24]);
  expect(pageRows(list, 99, 10)).toEqual([20, 21, 22, 23, 24]);
  expect(pageRows(list, 0, 10)).toHaveLength(10);
  expect(pageRows(list, 1, 0)).toHaveLength(25);
});
