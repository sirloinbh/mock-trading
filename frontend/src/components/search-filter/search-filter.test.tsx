// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/search-filter/
import { fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { expect, test, vi } from 'vitest';

import { FilterChip } from './filter-chip';
import { type SearchFilterGroup, SearchFilters } from './search-filters';
import { SearchSort } from './search-sort';

test('FilterChip shows "label: value" and a remove button that names the filter', () => {
  const onRemove = vi.fn();
  render(<FilterChip label="Category" value="Food" onRemove={onRemove} />);
  expect(screen.getByText('Category: Food')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Remove filter Category: Food' }));
  expect(onRemove).toHaveBeenCalledOnce();
});

const groups: SearchFilterGroup[] = [
  {
    id: 'category',
    label: 'Category',
    options: [
      { value: 'food', label: 'Food' },
      { value: 'rent', label: 'Rent' },
    ],
    value: [],
  },
  {
    id: 'month',
    label: 'Month',
    options: [{ value: '2026-12', label: 'December' }],
    value: [],
  },
];

function Example() {
  const [state, setState] = useState<Record<string, string[]>>({ category: [], month: [] });
  return (
    <SearchFilters
      groups={groups.map((group) => ({ ...group, value: state[group.id] ?? [] }))}
      onChange={(id, value) => setState((prev) => ({ ...prev, [id]: value }))}
      onClearAll={() => setState({ category: [], month: [] })}
    />
  );
}

test('SearchFilters names each group, lists the active filters and removes or clears them', () => {
  render(<Example />);
  expect(screen.queryByRole('list', { name: 'Active filters' })).toBeNull();
  const category = screen.getByRole('group', { name: 'Category' });
  fireEvent.click(within(category).getByRole('button', { name: 'Food' }));
  fireEvent.click(within(category).getByRole('button', { name: 'Rent' }));
  fireEvent.click(
    within(screen.getByRole('group', { name: 'Month' })).getByRole('button', { name: 'December' }),
  );
  const active = screen.getByRole('list', { name: 'Active filters' });
  expect(within(active).getAllByRole('listitem')).toHaveLength(3);
  expect(active).toHaveTextContent('Category: Food');
  expect(active).toHaveTextContent('Month: December');
  fireEvent.click(screen.getByRole('button', { name: 'Remove filter Category: Food' }));
  expect(
    within(screen.getByRole('list', { name: 'Active filters' })).getAllByRole('listitem'),
  ).toHaveLength(2);
  fireEvent.click(screen.getByRole('button', { name: 'Clear all' }));
  expect(screen.queryByRole('list', { name: 'Active filters' })).toBeNull();
});

test('SearchSort is a labelled select that reports the chosen option', () => {
  const onChange = vi.fn();
  render(
    <SearchSort
      value="newest"
      onChange={onChange}
      options={[
        { value: 'newest', label: 'Newest first' },
        { value: 'amount', label: 'Amount, high to low' },
      ]}
    />,
  );
  const select = screen.getByRole('combobox', { name: 'Sort by' });
  expect(select).toHaveValue('newest');
  fireEvent.change(select, { target: { value: 'amount' } });
  expect(onChange).toHaveBeenCalledWith('amount');
});
