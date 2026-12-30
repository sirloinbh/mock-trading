// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/table/
// The plain logic of DataTable (#148): sort, filter and page. No React, so it is tested on its own.

export type CellValue = string | number | null;
export type SortDirection = 'asc' | 'desc';
export type SortState = { id: string; direction: SortDirection } | null;

/** The next sort when a header is activated: ascending, then descending, then back to the original order. */
export function nextSort(current: SortState, id: string): SortState {
  if (current?.id !== id) return { id, direction: 'asc' };
  return current.direction === 'asc' ? { id, direction: 'desc' } : null;
}

// One collator for every comparison: `localeCompare` with options builds a new one each time (#366).
const collator = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });

function compare(a: CellValue, b: CellValue) {
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  return collator.compare(String(a), String(b));
}

/** Sorts a copy. Empty values (`null`) stay last in both directions; equal values keep their original order. */
export function sortRows<Row>(
  rows: Row[],
  value: (row: Row) => CellValue,
  direction: SortDirection,
) {
  const sign = direction === 'asc' ? 1 : -1;
  return rows
    .map((row, index) => ({ row, index, v: value(row) }))
    .sort((x, y) => {
      if (x.v === null || y.v === null)
        return x.v === y.v ? x.index - y.index : x.v === null ? 1 : -1;
      return compare(x.v, y.v) * sign || x.index - y.index;
    })
    .map((entry) => entry.row);
}

/** Rows where every word of the text appears in at least one of the searched values (case does not matter). */
export function filterRows<Row>(rows: Row[], text: string, values: ((row: Row) => CellValue)[]) {
  const words = text.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return rows;
  return rows.filter((row) => {
    const haystack = values.map((value) => String(value(row) ?? '').toLowerCase());
    return words.every((word) => haystack.some((cell) => cell.includes(word)));
  });
}

/** How many pages `total` rows take; at least 1. A `size` of 0 or less means one page with every row. */
export function pageCount(total: number, size: number) {
  return size > 0 ? Math.max(1, Math.ceil(total / size)) : 1;
}

/** The rows of a 1-based page, with the page kept inside the range. */
export function pageRows<Row>(rows: Row[], page: number, size: number) {
  if (size <= 0) return rows;
  const current = Math.min(Math.max(1, page), pageCount(rows.length, size));
  return rows.slice((current - 1) * size, current * size);
}
