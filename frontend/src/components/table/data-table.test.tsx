// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/table/
import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, test, vi } from 'vitest';

import { type Column, DataTable, Pagination } from './data-table';

type Fruit = { id: string; name: string; price: number; note: string };

const fruit: Fruit[] = [
  { id: 'a', name: 'Pear', price: 3, note: 'green' },
  { id: 'b', name: 'Apple', price: 10, note: 'red' },
  { id: 'c', name: 'Fig', price: 7, note: 'purple' },
];

const columns: Column<Fruit>[] = [
  { id: 'name', header: 'Name', cell: (r) => r.name, value: (r) => r.name, sticky: true },
  {
    id: 'price',
    header: 'Price',
    cell: (r) => `$${r.price}`,
    value: (r) => r.price,
    numeric: true,
  },
  { id: 'note', header: 'Note', cell: (r) => r.note, value: (r) => r.note, defaultHidden: true },
];

const names = () =>
  within(screen.getByRole('table', { name: 'Fruit' }))
    .getAllByRole('rowheader')
    .map((c) => c.textContent);

function setup(props: Partial<React.ComponentProps<typeof DataTable<Fruit>>> = {}) {
  return render(
    <DataTable caption="Fruit" columns={columns} rows={fruit} rowKey={(r) => r.id} {...props} />,
  );
}

test('it renders a captioned table with the rows and a count', () => {
  setup();
  expect(names()).toEqual(['Pear', 'Apple', 'Fig']);
  expect(screen.getByRole('status')).toHaveTextContent('3 rows');
});

test('a header button sorts ascending, then descending, then back, with aria-sort on the header', () => {
  setup();
  const header = screen.getByRole('columnheader', { name: 'Name' });
  const button = within(header).getByRole('button', { name: 'Name' });
  expect(header).not.toHaveAttribute('aria-sort');
  fireEvent.click(button);
  expect(header).toHaveAttribute('aria-sort', 'ascending');
  expect(names()).toEqual(['Apple', 'Fig', 'Pear']);
  fireEvent.click(button);
  expect(header).toHaveAttribute('aria-sort', 'descending');
  expect(names()).toEqual(['Pear', 'Fig', 'Apple']);
  fireEvent.click(button);
  expect(header).not.toHaveAttribute('aria-sort');
  expect(names()).toEqual(['Pear', 'Apple', 'Fig']);
});

test('numbers sort by size, not as text', () => {
  setup();
  fireEvent.click(screen.getByRole('button', { name: 'Price' }));
  expect(names()).toEqual(['Pear', 'Fig', 'Apple']);
});

test('the filter narrows the rows and the count says how many are left', () => {
  setup();
  fireEvent.change(screen.getByLabelText('Filter rows'), { target: { value: 'ap' } });
  expect(names()).toEqual(['Apple']);
  expect(screen.getByRole('status')).toHaveTextContent('1 of 3 rows');
  fireEvent.change(screen.getByLabelText('Filter rows'), { target: { value: 'nothing' } });
  expect(screen.getByText('No rows match.')).toBeInTheDocument();
  expect(screen.queryByRole('table')).toBeNull();
});

test('the filter also searches a hidden column', () => {
  setup();
  fireEvent.change(screen.getByLabelText('Filter rows'), { target: { value: 'purple' } });
  expect(names()).toEqual(['Fig']);
});

test('columns can be hidden and shown; the first column cannot be hidden', () => {
  setup();
  expect(screen.queryByRole('columnheader', { name: 'Note' })).toBeNull();
  const list = screen.getByRole('group', { name: 'Show columns' });
  expect(within(list).queryByRole('checkbox', { name: 'Name' })).toBeNull();
  fireEvent.click(within(list).getByRole('checkbox', { name: 'Note' }));
  expect(screen.getByRole('columnheader', { name: 'Note' })).toBeInTheDocument();
  fireEvent.click(within(list).getByRole('checkbox', { name: 'Price' }));
  expect(screen.queryByRole('columnheader', { name: 'Price' })).toBeNull();
});

test('rows are paged and the page returns to 1 when the filter changes', () => {
  const many = Array.from({ length: 12 }, (_, i) => ({
    id: String(i),
    name: `Item ${i + 1}`,
    price: i,
    note: '',
  }));
  setup({ rows: many, pageSize: 5 });
  expect(names()).toHaveLength(5);
  const nav = screen.getByRole('navigation', { name: 'Pagination' });
  expect(nav).toHaveTextContent('Page 1 of 3');
  expect(within(nav).getByRole('button', { name: /Previous/ })).toBeDisabled();
  fireEvent.click(within(nav).getByRole('button', { name: /Next/ }));
  fireEvent.click(within(nav).getByRole('button', { name: /Next/ }));
  expect(nav).toHaveTextContent('Page 3 of 3');
  expect(names()).toEqual(['Item 11', 'Item 12']);
  expect(within(nav).getByRole('button', { name: /Next/ })).toBeDisabled();
  fireEvent.change(screen.getByLabelText('Filter rows'), { target: { value: 'Item 12' } });
  expect(names()).toEqual(['Item 12']);
  expect(screen.queryByRole('navigation', { name: 'Pagination' })).toBeNull();
});

test('pageSize 0 shows every row and no pagination', () => {
  const many = Array.from({ length: 30 }, (_, i) => ({
    id: String(i),
    name: `Item ${i}`,
    price: i,
    note: '',
  }));
  setup({ rows: many, pageSize: 0 });
  expect(names()).toHaveLength(30);
  expect(screen.queryByRole('navigation', { name: 'Pagination' })).toBeNull();
});

test('the tools can be turned off', () => {
  setup({ filterable: false, columnToggle: false });
  expect(screen.queryByLabelText('Filter rows')).toBeNull();
  expect(screen.queryByText('Columns')).toBeNull();
});

test('phone="cards" adds a card list and a sort list that sorts the table', () => {
  setup({ phone: 'cards' });
  const list = screen.getByRole('list', { name: 'Fruit' });
  expect(within(list).getAllByRole('listitem')).toHaveLength(3);
  fireEvent.change(screen.getByLabelText('Sort by'), { target: { value: 'price:desc' } });
  expect(names()).toEqual(['Apple', 'Fig', 'Pear']);
  expect(
    within(screen.getByRole('list', { name: 'Fruit' })).getAllByRole('listitem')[0],
  ).toHaveTextContent('Apple');
});

test('Pagination reports page changes', () => {
  const seen: number[] = [];
  render(<Pagination page={2} pageCount={4} onPageChange={(p) => seen.push(p)} />);
  fireEvent.click(screen.getByRole('button', { name: /Previous/ }));
  fireEvent.click(screen.getByRole('button', { name: /Next/ }));
  expect(seen).toEqual([1, 3]);
});

test('selectable adds a checkbox per row named for the row, and a header checkbox for the page', () => {
  setup({ selectable: true, rowLabel: (r) => r.name });
  expect(screen.getByRole('checkbox', { name: 'Select Pear' })).not.toBeChecked();
  expect(
    screen.getByRole('checkbox', { name: 'Select all rows on this page' }),
  ).toBeInTheDocument();
  expect(screen.queryByRole('region', { name: 'Bulk actions' })).toBeNull();
});

test('picking rows shows the bulk bar with the count and the actions', () => {
  const seen: string[][] = [];
  setup({
    selectable: true,
    rowLabel: (r) => r.name,
    bulkActions: ({ selectedRows }) => (
      <button type="button" onClick={() => seen.push(selectedRows.map((r) => r.name))}>
        Delete
      </button>
    ),
  });
  fireEvent.click(screen.getByRole('checkbox', { name: 'Select Pear' }));
  fireEvent.click(screen.getByRole('checkbox', { name: 'Select Fig' }));
  const bar = screen.getByRole('region', { name: 'Bulk actions' });
  expect(within(bar).getByText('2 selected')).toBeInTheDocument();
  fireEvent.click(within(bar).getByRole('button', { name: 'Delete' }));
  expect(seen).toEqual([['Pear', 'Fig']]);
});

test('the header checkbox selects the rows on the page and shows a mixed state', () => {
  setup({ selectable: true });
  const head = screen.getByRole('checkbox', { name: 'Select all rows on this page' });
  fireEvent.click(screen.getByRole('checkbox', { name: 'Select a' }));
  expect(head).toHaveAttribute('aria-checked', 'mixed');
  fireEvent.click(head);
  expect(screen.getByRole('region', { name: 'Bulk actions' })).toHaveTextContent('3 selected');
  fireEvent.click(head);
  expect(screen.queryByRole('region', { name: 'Bulk actions' })).toBeNull();
});

test('clear selection empties it', () => {
  setup({ selectable: true });
  fireEvent.click(screen.getByRole('checkbox', { name: 'Select b' }));
  fireEvent.click(screen.getByRole('button', { name: 'Clear selection' }));
  expect(screen.getByRole('checkbox', { name: 'Select b' })).not.toBeChecked();
});

test('the selection survives sorting and filtering, and a chosen row is marked', () => {
  setup({ selectable: true, rowLabel: (r) => r.name });
  fireEvent.click(screen.getByRole('checkbox', { name: 'Select Pear' }));
  fireEvent.change(screen.getByLabelText('Filter rows'), { target: { value: 'fig' } });
  expect(screen.queryByRole('checkbox', { name: 'Select Pear' })).toBeNull();
  expect(screen.getByRole('region', { name: 'Bulk actions' })).toHaveTextContent('1 selected');
  fireEvent.change(screen.getByLabelText('Filter rows'), { target: { value: '' } });
  const pear = screen.getByRole('checkbox', { name: 'Select Pear' });
  expect(pear).toBeChecked();
  expect(pear.closest('tr')).toHaveAttribute('data-state', 'selected');
});

test('select all offers the rows beyond the page', () => {
  setup({ selectable: true, pageSize: 2 });
  fireEvent.click(screen.getByRole('checkbox', { name: 'Select all rows on this page' }));
  expect(screen.getByRole('region', { name: 'Bulk actions' })).toHaveTextContent('2 selected');
  fireEvent.click(screen.getByRole('button', { name: 'Select all 3 rows' }));
  expect(screen.getByRole('region', { name: 'Bulk actions' })).toHaveTextContent('3 selected');
});

test('a controlled selection follows the selected prop and reports changes', () => {
  const calls: string[][] = [];
  setup({ selectable: true, selected: ['b'], onSelectedChange: (k) => calls.push(k) });
  expect(screen.getByRole('checkbox', { name: 'Select b' })).toBeChecked();
  fireEvent.click(screen.getByRole('checkbox', { name: 'Select a' }));
  expect(calls).toEqual([['b', 'a']]);
  expect(screen.getByRole('checkbox', { name: 'Select a' })).not.toBeChecked();
});

test('selected rows that are removed no longer count and the bulk bar goes away', () => {
  const { rerender } = setup({ selectable: true, rowLabel: (r) => r.name });
  fireEvent.click(screen.getByRole('checkbox', { name: 'Select Pear' }));
  fireEvent.click(screen.getByRole('checkbox', { name: 'Select Fig' }));
  expect(screen.getByRole('region', { name: 'Bulk actions' })).toHaveTextContent('2 selected');
  rerender(
    <DataTable
      caption="Fruit"
      columns={columns}
      rows={fruit.filter((r) => r.id === 'b')}
      rowKey={(r) => r.id}
      selectable
    />,
  );
  expect(screen.queryByRole('region', { name: 'Bulk actions' })).toBeNull();
});

test('a page change and a ticked row do not filter or sort again (#366)', () => {
  const value = vi.fn((r: Fruit) => r.name);
  setup({
    columns: [{ id: 'name', header: 'Name', cell: (r) => r.name, value }],
    initialSort: { id: 'name', direction: 'asc' },
    pageSize: 2,
    selectable: true,
  });
  expect(names()).toEqual(['Apple', 'Fig']);
  value.mockClear();
  fireEvent.click(screen.getByRole('checkbox', { name: 'Select b' }));
  fireEvent.click(screen.getByRole('button', { name: 'Next' }));
  expect(names()).toEqual(['Pear']);
  expect(value).not.toHaveBeenCalled();

  fireEvent.click(screen.getByRole('button', { name: 'Name' }));
  expect(names()).toEqual(['Pear', 'Fig']);
  expect(value).toHaveBeenCalled();
});
