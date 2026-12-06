// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/long-list/
import * as React from 'react';

import { LoadMore } from './load-more';

// A list that asks for more rows when the reader nears its end (Atlas: infinite-scroll). Put the rows in `children`.
// An invisible marker after them calls `onLoadMore` when it comes within `rootMargin` of the screen; the LoadMore
// button below stays, so a keyboard or screen reader user can ask for more without scrolling, and so the list still
// works where IntersectionObserver is missing. It never calls again while loading or after an error: the reader
// presses "Try again". Do not use it for a list with a footer the reader needs to reach; use LoadMore alone.
function InfiniteScroll({
  hasMore,
  loading = false,
  error,
  loadedCount,
  onLoadMore,
  rootMargin = '200px',
  children,
}: {
  hasMore: boolean;
  loading?: boolean | undefined;
  error?: string | undefined;
  loadedCount?: number | undefined;
  onLoadMore: () => void;
  rootMargin?: string | undefined;
  children: React.ReactNode;
}) {
  const marker = React.useRef<HTMLDivElement>(null);
  const callback = React.useRef(onLoadMore);
  React.useEffect(() => {
    callback.current = onLoadMore;
  });
  const idle = hasMore && !loading && !error;
  React.useEffect(() => {
    const el = marker.current;
    if (!el || !idle || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) callback.current();
      },
      { rootMargin },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [idle, rootMargin]);
  return (
    <div data-slot="infinite-scroll">
      {children}
      <div ref={marker} aria-hidden data-slot="infinite-scroll-marker" className="h-px" />
      <LoadMore
        hasMore={hasMore}
        loading={loading}
        error={error}
        loadedCount={loadedCount}
        onLoadMore={onLoadMore}
        className="py-4"
      />
    </div>
  );
}

export { InfiniteScroll };
