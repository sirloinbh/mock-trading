// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/sortable/
// Pure helpers for reordering lists and moving items between columns. The components call them for every pointer move and key
// press; they never change their input.

export type Column<T> = { id: string; title: string; items: T[] };

/** A copy of `list` with the item at `from` moved to `to` (both clamped to the list). */
export function moveItem<T>(list: readonly T[], from: number, to: number): T[] {
  if (from < 0 || from >= list.length) return [...list];
  const next = [...list];
  const moved = next.splice(from, 1);
  next.splice(Math.min(Math.max(to, 0), next.length), 0, ...moved);
  return next;
}

export type Place = { column: number; index: number };

/** Where an item is, or null when no column has it. */
export function findItem<T>(
  columns: readonly Column<T>[],
  id: string,
  getId: (item: T) => string,
): Place | null {
  for (let column = 0; column < columns.length; column += 1) {
    const index = columns[column]?.items.findIndex((item) => getId(item) === id) ?? -1;
    if (index >= 0) return { column, index };
  }
  return null;
}

/** A copy of `columns` with the item at `from` placed at `to` (the column and the index in it, both clamped). */
export function moveBetween<T>(columns: readonly Column<T>[], from: Place, to: Place): Column<T>[] {
  const source = columns[from.column];
  if (!source || from.index < 0 || from.index >= source.items.length)
    return columns.map((c) => ({ ...c, items: [...c.items] }));
  const picked = source.items.slice(from.index, from.index + 1);
  const target = Math.min(Math.max(to.column, 0), columns.length - 1);
  return columns.map((column, c) => {
    const items = column.items.filter((_, i) => !(c === from.column && i === from.index));
    if (c === target) items.splice(Math.min(Math.max(to.index, 0), items.length), 0, ...picked);
    return { ...column, items };
  });
}

/** True when the two arrangements hold the same ids in the same order. */
export function sameOrder<T>(
  a: readonly Column<T>[],
  b: readonly Column<T>[],
  getId: (item: T) => string,
): boolean {
  return (
    a.length === b.length &&
    a.every((column, c) => {
      const other = b[c]?.items ?? [];
      return (
        column.items.length === other.length &&
        column.items.every((item, i) => {
          const match = other[i];
          return match !== undefined && getId(item) === getId(match);
        })
      );
    })
  );
}

/** The index a dragged item takes among the other items: how many of them have their middle above `y`. */
export function indexFromPoint(
  rects: ReadonlyArray<{ top: number; height: number }>,
  y: number,
): number {
  return rects.filter((r) => r.top + r.height / 2 < y).length;
}

/**
 * The column under the pointer, or the nearest one when the pointer is outside every column. The sideways distance
 * decides first (columns side by side); the vertical distance breaks a tie, so columns stacked on a phone, which all
 * cover the same x range, are told apart by `y`.
 */
export function columnFromPoint(
  rects: ReadonlyArray<{ left: number; right: number; top?: number; bottom?: number }>,
  x: number,
  y?: number,
): number {
  if (rects.length === 0) return 0;
  let best = 0;
  let bestX = Infinity;
  let bestY = Infinity;
  rects.forEach((r, i) => {
    const dx = x < r.left ? r.left - x : x > r.right ? x - r.right : 0;
    const dy =
      y === undefined || r.top === undefined || r.bottom === undefined
        ? 0
        : y < r.top
          ? r.top - y
          : y > r.bottom
            ? y - r.bottom
            : 0;
    if (dx < bestX || (dx === bestX && dy < bestY)) {
      best = i;
      bestX = dx;
      bestY = dy;
    }
  });
  return best;
}
