// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/search-assist/
import { act, fireEvent, render, renderHook, screen, within } from '@testing-library/react';
import { beforeEach, expect, test, vi } from 'vitest';

import { RecentSearches } from './recent-searches';
import { SearchSuggestions } from './search-suggestions';
import { SearchTermHighlight } from './search-term-highlight';
import { splitByTerms } from './search-term-match';
import { useRecentSearches } from './use-recent-searches';

beforeEach(() => window.localStorage.clear());

test('splitByTerms matches every word anywhere, ignoring case, and escapes special characters', () => {
  expect(splitByTerms('Monthly Food budget', 'food month')).toEqual([
    { text: 'Month', match: true },
    { text: 'ly ', match: false },
    { text: 'Food', match: true },
    { text: ' budget', match: false },
  ]);
  expect(splitByTerms('a (b) c', '(b)')).toEqual([
    { text: 'a ', match: false },
    { text: '(b)', match: true },
    { text: ' c', match: false },
  ]);
  expect(splitByTerms('Anything', '  ')).toEqual([{ text: 'Anything', match: false }]);
  expect(splitByTerms('', 'x')).toEqual([{ text: '', match: false }]);
});

test('SearchTermHighlight wraps the matches in mark and keeps the text whole', () => {
  const { container } = render(<SearchTermHighlight text="Food and drink" query="food drink" />);
  expect([...container.querySelectorAll('mark')].map((m) => m.textContent)).toEqual([
    'Food',
    'drink',
  ]);
  expect(container).toHaveTextContent('Food and drink');
});

test('SearchSuggestions lists named rows, reports the choice and moves focus with the arrows', () => {
  const onSelect = vi.fn();
  render(
    <SearchSuggestions query="fo" suggestions={['Food', 'Fuel', 'Forecast']} onSelect={onSelect} />,
  );
  const list = screen.getByRole('list', { name: 'Search suggestions' });
  const buttons = within(list).getAllByRole('button');
  expect(buttons).toHaveLength(3);
  buttons[0]?.focus();
  fireEvent.keyDown(buttons[0] ?? list, { key: 'ArrowDown' });
  expect(buttons[1]).toHaveFocus();
  fireEvent.keyDown(buttons[1] ?? list, { key: 'End' });
  expect(buttons[2]).toHaveFocus();
  fireEvent.keyDown(buttons[2] ?? list, { key: 'ArrowDown' });
  expect(buttons[2]).toHaveFocus();
  fireEvent.keyDown(buttons[2] ?? list, { key: 'Home' });
  expect(buttons[0]).toHaveFocus();
  fireEvent.click(buttons[1] ?? list);
  expect(onSelect).toHaveBeenCalledWith('Fuel');
});

test('SearchSuggestions shows the empty message or nothing', () => {
  const { container, rerender } = render(
    <SearchSuggestions
      query="zz"
      suggestions={[]}
      onSelect={() => {}}
      emptyMessage="No suggestions"
    />,
  );
  expect(screen.getByText('No suggestions')).toBeInTheDocument();
  rerender(<SearchSuggestions query="zz" suggestions={[]} onSelect={() => {}} />);
  expect(container).toBeEmptyDOMElement();
});

test('RecentSearches runs, removes and clears, and draws nothing when empty', () => {
  const onSelect = vi.fn();
  const onRemove = vi.fn();
  const onClear = vi.fn();
  const { container, rerender } = render(
    <RecentSearches
      items={['rent', 'coffee']}
      onSelect={onSelect}
      onRemove={onRemove}
      onClear={onClear}
    />,
  );
  expect(screen.getByRole('region', { name: 'Recent searches' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'rent' }));
  expect(onSelect).toHaveBeenCalledWith('rent');
  fireEvent.click(screen.getByRole('button', { name: 'Remove coffee' }));
  expect(onRemove).toHaveBeenCalledWith('coffee');
  fireEvent.click(screen.getByRole('button', { name: 'Clear all' }));
  expect(onClear).toHaveBeenCalledOnce();
  rerender(<RecentSearches items={[]} onSelect={onSelect} />);
  expect(container).toBeEmptyDOMElement();
});

test('useRecentSearches keeps newest first without duplicates, caps the list and persists it', () => {
  const { result, unmount } = renderHook(() => useRecentSearches('test:search', 3));
  act(() => result.current.add('rent'));
  act(() => result.current.add('  '));
  act(() => result.current.add('coffee'));
  act(() => result.current.add('Rent'));
  expect(result.current.items).toEqual(['Rent', 'coffee']);
  act(() => result.current.add('a'));
  act(() => result.current.add('b'));
  expect(result.current.items).toEqual(['b', 'a', 'Rent']);
  unmount();
  const again = renderHook(() => useRecentSearches('test:search', 3));
  expect(again.result.current.items).toEqual(['b', 'a', 'Rent']);
  act(() => again.result.current.remove('a'));
  expect(again.result.current.items).toEqual(['b', 'Rent']);
  act(() => again.result.current.clear());
  expect(again.result.current.items).toEqual([]);
});

test('useRecentSearches ignores broken stored data', () => {
  window.localStorage.setItem('test:search', '{not json');
  expect(renderHook(() => useRecentSearches('test:search')).result.current.items).toEqual([]);
  window.localStorage.setItem('test:search', JSON.stringify(['ok', 3, null]));
  expect(renderHook(() => useRecentSearches('test:search')).result.current.items).toEqual(['ok']);
});
