// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/table/
import { type ReactNode, useId, useMemo, useState } from 'react';

import { FilterIcon, NextIcon, PreviousIcon, SearchIcon, SortIcon } from '../../lib/icons';
import { cn } from '../../lib/utils';
import { Button } from '../ui/button';
import { Checkbox } from '../ui/checkbox';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { NativeSelect } from '../ui/native-select';
import {
  type CellValue,
  filterRows,
  nextSort,
  pageCount,
  pageRows,
  sortRows,
  type SortState,
} from './data-table-model';
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from './table';

// A data table that sorts, filters, hides columns and pages (#148). It builds on Table. Use it when people look rows up
// or compare them; a table of a few fixed rows stays a plain Table. Sorting is a button inside the header with
// `aria-sort` on the header; the filter and the page change are announced through a live count. On a phone the rows can
// become cards (`phone="cards"`) and the sort is picked from a list, because a header button is hard to reach there.
// The data is held by the screen: DataTable sorts, filters and pages the rows it is given in the browser. For a list
// that is paged by the server, use Pagination on its own.

type Column<Row> = {
  id: string;
  /** The column header text. */
  header: string;
  /** What the cell shows. */
  cell: (row: Row) => ReactNode;
  /** The value that is sorted and searched. Without it the column can be neither. */
  value?: ((row: Row) => CellValue) | undefined;
  /** Right-aligned digits that line up. */
  numeric?: boolean | undefined;
  /** Keeps the column in place while the table scrolls sideways. Use it for the first column. */
  sticky?: boolean | undefined;
  /** The column cannot be hidden. The first column is never hideable. */
  required?: boolean | undefined;
  /** Hidden until the user shows it from the Columns list. */
  defaultHidden?: boolean | undefined;
};

type PaginationProps = {
  /** The current page, starting at 1. */
  page: number;
  pageCount: number;
  onPageChange: (page: number) => void;
  className?: string | undefined;
};

/** Previous and Next with the position in words ("Page 2 of 5"). The buttons use the shared icons and are 40px (48px on touch). */
function Pagination({ page, pageCount: total, onPageChange, className }: PaginationProps) {
  return (
    <nav
      aria-label="Pagination"
      data-slot="pagination"
      className={cn('flex items-center justify-between gap-2 text-body-sm', className)}
    >
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={page <= 1}
        onClick={() => onPageChange(page - 1)}
      >
        <PreviousIcon aria-hidden />
        Previous
      </Button>
      <span aria-live="polite" className="text-muted-foreground">
        Page {page} of {total}
      </span>
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={page >= total}
        onClick={() => onPageChange(page + 1)}
      >
        Next
        <NextIcon aria-hidden />
      </Button>
    </nav>
  );
}

const ariaSort = { asc: 'ascending', desc: 'descending' } as const;

function DataTable<Row>({
  caption,
  columns,
  rows,
  rowKey,
  filterable = true,
  columnToggle = true,
  pageSize = 10,
  initialSort = null,
  phone = 'scroll',
  emptyMessage = 'No rows match.',
  selectable = false,
  selected,
  onSelectedChange,
  rowLabel,
  bulkActions,
  className,
}: {
  /** Names the table; visible. */
  caption: string;
  columns: Column<Row>[];
  rows: Row[];
  /** A stable key for a row. */
  rowKey: (row: Row) => string;
  /** Show the filter box. It searches every column that has a `value`. */
  filterable?: boolean | undefined;
  /** Show the Columns list. */
  columnToggle?: boolean | undefined;
  /** Rows per page; 0 shows every row and no pagination. */
  pageSize?: number | undefined;
  initialSort?: SortState | undefined;
  /** `scroll` keeps the table and scrolls it sideways on a phone; `cards` shows each row as a card below 640px. */
  phone?: 'scroll' | 'cards' | undefined;
  /** Shown when the filter leaves no rows. */
  emptyMessage?: string | undefined;
  /** Add a checkbox column. The header checkbox selects the rows of the current page. */
  selectable?: boolean | undefined;
  /** The keys (from `rowKey`) of the selected rows, to control the selection. Leave it out to let the table keep it. */
  selected?: string[] | undefined;
  onSelectedChange?: ((keys: string[]) => void) | undefined;
  /** Names a row for its checkbox ("Select <label>"). Default: the row key. */
  rowLabel?: ((row: Row) => string) | undefined;
  /** The actions of the bulk bar, shown while rows are selected. */
  bulkActions?: ((context: { selectedRows: Row[]; clear: () => void }) => ReactNode) | undefined;
  className?: string | undefined;
}) {
  const id = useId();
  const [sort, setSort] = useState<SortState>(initialSort);
  const [text, setText] = useState('');
  const [page, setPage] = useState(1);
  const [ownSelection, setOwnSelection] = useState<string[]>([]);
  const [hidden, setHidden] = useState<Set<string>>(
    () => new Set(columns.filter((c) => c.defaultHidden).map((c) => c.id)),
  );

  const visible = columns.filter((c) => !hidden.has(c.id));
  // Kept between renders, so a page change or a ticked row does not filter and sort again (#366).
  const filtered = useMemo(
    () =>
      filterRows(
        rows,
        text,
        columns.flatMap((c) => (c.value ? [c.value] : [])),
      ),
    [rows, text, columns],
  );
  const sorted = useMemo(() => {
    const value = columns.find((c) => c.id === sort?.id)?.value;
    return sort && value ? sortRows(filtered, value, sort.direction) : filtered;
  }, [filtered, sort, columns]);
  const pages = pageCount(sorted.length, pageSize);
  const current = Math.min(page, pages);
  const shown = pageRows(sorted, current, pageSize);
  const sortable = columns.filter((c) => c.value);
  const toggleable = columns.filter((c, i) => i > 0 && !c.required);
  const cards = phone === 'cards';

  // Selection is kept by row key, so it survives sorting, filtering and paging.
  // Keys of rows that are gone (removed by a bulk action, say) are ignored, so the count matches `selectedRows`.
  const existing = new Set(rows.map(rowKey));
  const keys = (selected ?? ownSelection).filter((key) => existing.has(key));
  const chosen = new Set(keys);
  const setKeys = (next: string[]) => {
    if (selected === undefined) setOwnSelection(next);
    onSelectedChange?.(next);
  };
  const pageKeys = shown.map(rowKey);
  const pageAll = pageKeys.length > 0 && pageKeys.every((key) => chosen.has(key));
  const pageSome = pageKeys.some((key) => chosen.has(key));
  const toggleRow = (key: string, on: boolean) =>
    setKeys(on ? [...keys, key] : keys.filter((k) => k !== key));
  const togglePage = (on: boolean) =>
    setKeys(
      on
        ? [...keys, ...pageKeys.filter((key) => !chosen.has(key))]
        : keys.filter((key) => !pageKeys.includes(key)),
    );
  const selectedRows = rows.filter((row) => chosen.has(rowKey(row)));
  const labelOf = (row: Row) => (rowLabel ? rowLabel(row) : rowKey(row));

  const sortValue = sort ? `${sort.id}:${sort.direction}` : '';
  const total = rows.length;

  const toolbar =
    filterable || (columnToggle && toggleable.length > 0) || (cards && sortable.length > 0) ? (
      <div data-slot="data-table-toolbar" className="flex flex-wrap items-end gap-3">
        {filterable ? (
          <div className="flex min-w-48 flex-1 flex-col gap-2">
            <Label htmlFor={`${id}-filter`}>Filter rows</Label>
            <div className="relative">
              <SearchIcon
                aria-hidden
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
              />
              <Input
                id={`${id}-filter`}
                type="search"
                value={text}
                className="pl-9"
                onChange={(event) => {
                  setText(event.target.value);
                  setPage(1);
                }}
              />
            </div>
          </div>
        ) : null}
        {cards && sortable.length > 0 ? (
          <div className="flex min-w-40 flex-col gap-2 sm:hidden">
            <Label htmlFor={`${id}-sort`}>Sort by</Label>
            <NativeSelect
              id={`${id}-sort`}
              value={sortValue}
              onChange={(event) => {
                const [columnId, direction] = event.target.value.split(':');
                setSort(columnId ? { id: columnId, direction: direction as 'asc' | 'desc' } : null);
                setPage(1);
              }}
            >
              <option value="">Original order</option>
              {sortable.flatMap((c) => [
                <option key={`${c.id}-asc`} value={`${c.id}:asc`}>
                  {c.header} (ascending)
                </option>,
                <option key={`${c.id}-desc`} value={`${c.id}:desc`}>
                  {c.header} (descending)
                </option>,
              ])}
            </NativeSelect>
          </div>
        ) : null}
        {columnToggle && toggleable.length > 0 ? (
          <details data-slot="data-table-columns" className="relative">
            <summary className="inline-flex h-10 cursor-pointer list-none items-center gap-2 rounded-md border border-input px-3 text-body-sm font-medium pointer-coarse:min-h-12 [&::-webkit-details-marker]:hidden">
              <FilterIcon aria-hidden className="size-4" />
              Columns
            </summary>
            <fieldset className="absolute right-0 z-10 mt-1 flex min-w-48 flex-col gap-3 rounded-md border border-border bg-popover p-3 text-popover-foreground shadow-md">
              <legend className="sr-only">Show columns</legend>
              {toggleable.map((c) => (
                <div key={c.id} className="flex items-center gap-2">
                  <Checkbox
                    id={`${id}-col-${c.id}`}
                    checked={!hidden.has(c.id)}
                    onCheckedChange={(checked) =>
                      setHidden((prev) => {
                        const next = new Set(prev);
                        if (checked === true) next.delete(c.id);
                        else next.add(c.id);
                        return next;
                      })
                    }
                  />
                  <Label htmlFor={`${id}-col-${c.id}`}>{c.header}</Label>
                </div>
              ))}
            </fieldset>
          </details>
        ) : null}
      </div>
    ) : null;

  return (
    <div data-slot="data-table" className={cn('flex flex-col gap-3', className)}>
      {toolbar}
      <p role="status" className="text-caption text-muted-foreground">
        {sorted.length === total ? `${total} rows` : `${sorted.length} of ${total} rows`}
      </p>
      {selectable && keys.length > 0 ? (
        <div
          role="region"
          aria-label="Bulk actions"
          data-slot="data-table-bulk-bar"
          className="flex flex-wrap items-center gap-2 rounded-md border border-border bg-muted p-3"
        >
          <p role="status" className="text-body-sm font-medium">
            {keys.length} selected
          </p>
          {pageAll && sorted.length > pageKeys.length && keys.length < sorted.length ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setKeys([...new Set([...keys, ...sorted.map(rowKey)])])}
            >
              Select all {sorted.length} rows
            </Button>
          ) : null}
          <Button type="button" variant="ghost" size="sm" onClick={() => setKeys([])}>
            Clear selection
          </Button>
          <div className="ml-auto flex flex-wrap gap-2">
            {bulkActions?.({ selectedRows, clear: () => setKeys([]) })}
          </div>
        </div>
      ) : null}
      {sorted.length === 0 ? (
        <p className="rounded-md border border-border p-4 text-body-sm text-muted-foreground">
          {emptyMessage}
        </p>
      ) : (
        <>
          <div className={cn(cards && 'hidden sm:block')}>
            <Table label={caption}>
              <TableCaption>{caption}</TableCaption>
              <TableHeader>
                <TableRow>
                  {selectable ? (
                    <TableHead className="w-12">
                      <Checkbox
                        aria-label="Select all rows on this page"
                        checked={pageAll ? true : pageSome ? 'indeterminate' : false}
                        onCheckedChange={(on) => togglePage(on === true)}
                      />
                    </TableHead>
                  ) : null}
                  {visible.map((c) => {
                    const active = sort?.id === c.id ? sort : null;
                    return (
                      <TableHead
                        key={c.id}
                        numeric={c.numeric}
                        sticky={c.sticky}
                        aria-sort={active ? ariaSort[active.direction] : undefined}
                      >
                        {c.value ? (
                          <button
                            type="button"
                            className={cn(
                              'inline-flex min-h-10 cursor-pointer items-center gap-1 rounded-sm font-medium outline-none focus-visible:ring-[3px] focus-visible:ring-ring pointer-coarse:min-h-12',
                              c.numeric && 'flex-row-reverse',
                            )}
                            onClick={() => {
                              setSort(nextSort(sort, c.id));
                              setPage(1);
                            }}
                          >
                            {c.header}
                            <SortIcon
                              aria-hidden
                              className={cn(
                                'size-4',
                                active ? 'text-foreground' : 'text-muted-foreground',
                              )}
                            />
                          </button>
                        ) : (
                          c.header
                        )}
                      </TableHead>
                    );
                  })}
                </TableRow>
              </TableHeader>
              <TableBody>
                {shown.map((row) => (
                  <TableRow
                    key={rowKey(row)}
                    data-state={chosen.has(rowKey(row)) ? 'selected' : undefined}
                    className="data-[state=selected]:bg-muted"
                  >
                    {selectable ? (
                      <TableCell className="w-12">
                        <Checkbox
                          aria-label={`Select ${labelOf(row)}`}
                          checked={chosen.has(rowKey(row))}
                          onCheckedChange={(on) => toggleRow(rowKey(row), on === true)}
                        />
                      </TableCell>
                    ) : null}
                    {visible.map((c, i) =>
                      i === 0 ? (
                        <TableHead
                          key={c.id}
                          scope="row"
                          numeric={c.numeric}
                          sticky={c.sticky}
                          className="font-normal"
                        >
                          {c.cell(row)}
                        </TableHead>
                      ) : (
                        <TableCell key={c.id} numeric={c.numeric} sticky={c.sticky}>
                          {c.cell(row)}
                        </TableCell>
                      ),
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          {cards ? (
            <ul aria-label={caption} className="flex flex-col gap-3 sm:hidden">
              {shown.map((row) => (
                <li
                  key={rowKey(row)}
                  data-state={chosen.has(rowKey(row)) ? 'selected' : undefined}
                  className="rounded-md border border-border p-3 data-[state=selected]:bg-muted"
                >
                  {selectable ? (
                    <div className="mb-2 flex items-center gap-2">
                      <Checkbox
                        aria-label={`Select ${labelOf(row)}`}
                        checked={chosen.has(rowKey(row))}
                        onCheckedChange={(on) => toggleRow(rowKey(row), on === true)}
                      />
                    </div>
                  ) : null}
                  <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-body-sm">
                    {visible.map((c) => (
                      <div key={c.id} className="col-span-2 grid grid-cols-subgrid">
                        <dt className="text-muted-foreground">{c.header}</dt>
                        <dd className={cn(c.numeric && 'text-right tabular-nums')}>
                          {c.cell(row)}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </li>
              ))}
            </ul>
          ) : null}
          {pages > 1 ? (
            <Pagination page={current} pageCount={pages} onPageChange={setPage} />
          ) : null}
        </>
      )}
    </div>
  );
}

export { type Column, DataTable, Pagination };
