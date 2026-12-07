// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/search-filter/
import { fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { expect, test, vi } from 'vitest';

import { FilterChip } from './filter-chip';
import { type SearchFilterGroup, SearchFilters } from './search-filters';
import { SearchScopeTabs } from './search-scope-tabs';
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

function ScopeDemo({ counts = [12, 4, 8] }: { counts?: (number | undefined)[] }) {
  const [value, setValue] = useState('all');
  return (
    <>
      <SearchScopeTabs
        panelId="results"
        value={value}
        onChange={setValue}
        scopes={[
          { value: 'all', label: 'All', count: counts[0] },
          { value: 'pages', label: 'Pages', count: counts[1] },
          { value: 'content', label: 'Content', count: counts[2] },
        ]}
      />
      <div id="results" role="tabpanel" />
    </>
  );
}

test('SearchScopeTabs is a tab list whose tabs name their count and control the results', () => {
  render(<ScopeDemo />);
  const list = screen.getByRole('tablist', { name: 'Search scope' });
  const tabs = within(list).getAllByRole('tab');
  expect(tabs.map((tab) => tab.textContent)).toEqual([
    'All1212 results',
    'Pages44 results',
    'Content88 results',
  ]);
  expect(tabs[0]).toHaveAttribute('aria-selected', 'true');
  expect(tabs[0]).toHaveAttribute('aria-controls', 'results');
  expect(tabs.map((tab) => tab.tabIndex)).toEqual([0, -1, -1]);
  expect(screen.getByRole('status')).toHaveTextContent('All: 12 results');
});

test('SearchScopeTabs chooses by click and announces the new scope', () => {
  render(<ScopeDemo />);
  fireEvent.click(screen.getByRole('tab', { name: /Pages/ }));
  expect(screen.getByRole('tab', { name: /Pages/ })).toHaveAttribute('aria-selected', 'true');
  expect(screen.getByRole('status')).toHaveTextContent('Pages: 4 results');
});

test('SearchScopeTabs moves with the arrows, Home and End, wrapping around', () => {
  render(<ScopeDemo />);
  const tab = (name: RegExp) => screen.getByRole('tab', { name });
  tab(/All/).focus();
  fireEvent.keyDown(tab(/All/), { key: 'ArrowRight' });
  expect(tab(/Pages/)).toHaveFocus();
  expect(tab(/Pages/)).toHaveAttribute('aria-selected', 'true');
  fireEvent.keyDown(tab(/Pages/), { key: 'End' });
  expect(tab(/Content/)).toHaveFocus();
  fireEvent.keyDown(tab(/Content/), { key: 'ArrowRight' });
  expect(tab(/All/)).toHaveFocus();
  fireEvent.keyDown(tab(/All/), { key: 'ArrowLeft' });
  expect(tab(/Content/)).toHaveFocus();
  fireEvent.keyDown(tab(/Content/), { key: 'Home' });
  expect(tab(/All/)).toHaveFocus();
});

test('SearchScopeTabs without counts shows plain tabs and an empty status', () => {
  render(<ScopeDemo counts={[undefined, undefined, undefined]} />);
  expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual([
    'All',
    'Pages',
    'Content',
  ]);
  expect(screen.getByRole('status')).toBeEmptyDOMElement();
});
