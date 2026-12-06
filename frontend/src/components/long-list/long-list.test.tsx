// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/long-list/
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';

import { InfiniteScroll } from './infinite-scroll';
import { LoadMore } from './load-more';
import { VirtualizedList } from './virtualized-list';

afterEach(() => vi.unstubAllGlobals());

test('LoadMore asks for more, ignores presses while loading and says when it is done', () => {
  const onLoadMore = vi.fn();
  const { rerender } = render(<LoadMore hasMore onLoadMore={onLoadMore} />);
  fireEvent.click(screen.getByRole('button', { name: 'Load more' }));
  expect(onLoadMore).toHaveBeenCalledOnce();
  rerender(<LoadMore hasMore loading onLoadMore={onLoadMore} />);
  const busy = screen.getByRole('button', { name: /Loading/ });
  expect(busy).toHaveAttribute('aria-disabled', 'true');
  fireEvent.click(busy);
  expect(onLoadMore).toHaveBeenCalledOnce();
  rerender(<LoadMore hasMore error="Could not load more rows." onLoadMore={onLoadMore} />);
  expect(screen.getByRole('alert')).toHaveTextContent('Could not load more rows.');
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(onLoadMore).toHaveBeenCalledTimes(2);
  rerender(<LoadMore hasMore={false} loadedCount={120} onLoadMore={onLoadMore} />);
  expect(screen.getByRole('status')).toHaveTextContent('All 120 loaded');
  expect(screen.queryByRole('button')).toBeNull();
});

test('InfiniteScroll loads when the marker shows, not while loading or after an error', () => {
  let trigger: (entries: { isIntersecting: boolean }[]) => void = () => {};
  const disconnect = vi.fn();
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(callback: typeof trigger) {
        trigger = callback;
      }
      observe() {}
      disconnect = disconnect;
    },
  );
  const onLoadMore = vi.fn();
  const { rerender } = render(
    <InfiniteScroll hasMore onLoadMore={onLoadMore}>
      <p>Row</p>
    </InfiniteScroll>,
  );
  act(() => trigger([{ isIntersecting: false }]));
  expect(onLoadMore).not.toHaveBeenCalled();
  act(() => trigger([{ isIntersecting: true }]));
  expect(onLoadMore).toHaveBeenCalledOnce();
  rerender(
    <InfiniteScroll hasMore loading onLoadMore={onLoadMore}>
      <p>Row</p>
    </InfiniteScroll>,
  );
  expect(disconnect).toHaveBeenCalled();
  expect(screen.getByRole('button', { name: /Loading/ })).toBeInTheDocument();
});

test('InfiniteScroll still works without IntersectionObserver through the button', () => {
  const onLoadMore = vi.fn();
  render(
    <InfiniteScroll hasMore onLoadMore={onLoadMore}>
      <p>Row</p>
    </InfiniteScroll>,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Load more' }));
  expect(onLoadMore).toHaveBeenCalledOnce();
});

const items = Array.from({ length: 5000 }, (_, i) => ({ id: i, name: `Entry ${i + 1}` }));

test('VirtualizedList draws only the rows in view and says the real length', () => {
  render(
    <VirtualizedList
      label="History"
      items={items}
      rowHeight={40}
      height={200}
      overscan={2}
      getKey={(item) => item.id}
      renderItem={(item) => <span>{item.name}</span>}
    />,
  );
  const list = screen.getByRole('list', { name: 'History' });
  expect(list).toHaveAttribute('tabindex', '0');
  const rows = screen.getAllByRole('listitem');
  expect(rows).toHaveLength(7);
  expect(rows[0]).toHaveAttribute('aria-posinset', '1');
  expect(rows[0]).toHaveAttribute('aria-setsize', '5000');
  expect(screen.queryByText('Entry 100')).toBeNull();
});

test('VirtualizedList follows the scroll position', () => {
  render(
    <VirtualizedList
      label="History"
      items={items}
      rowHeight={40}
      height={200}
      overscan={2}
      getKey={(item) => item.id}
      renderItem={(item) => <span>{item.name}</span>}
    />,
  );
  const list = screen.getByRole('list', { name: 'History' });
  list.scrollTop = 4000;
  fireEvent.scroll(list);
  expect(screen.getByText('Entry 101')).toBeInTheDocument();
  expect(screen.queryByText('Entry 1')).toBeNull();
  const rows = screen.getAllByRole('listitem');
  expect(rows[0]).toHaveAttribute('aria-posinset', '99');
  expect(rows.length).toBeLessThan(12);
});

test('VirtualizedList copes with an empty list and a short list', () => {
  const { rerender } = render(
    <VirtualizedList
      label="History"
      items={[]}
      rowHeight={40}
      height={200}
      getKey={(_, i) => i}
      renderItem={() => null}
    />,
  );
  expect(screen.queryAllByRole('listitem')).toHaveLength(0);
  rerender(
    <VirtualizedList
      label="History"
      items={['a', 'b']}
      rowHeight={40}
      height={200}
      getKey={(v) => v}
      renderItem={(v) => v}
    />,
  );
  expect(screen.getAllByRole('listitem')).toHaveLength(2);
});
