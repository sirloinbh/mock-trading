// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/long-list/
import type * as React from 'react';

import { cn } from '../../lib/utils';
import { Button } from '../ui/button';
import { Spinner } from '../ui/spinner';

// The control under a list that shows more rows (Atlas: load-more). It has four states, all in words: more rows can be
// loaded ("Load more"), loading ("Loading", the button ignores presses but keeps focus), failed (an alert with "Try
// again") and finished ("All 120 loaded"). Use it alone for a short history, or inside InfiniteScroll, where it is
// the keyboard way to ask for more.
function LoadMore({
  hasMore,
  loading = false,
  error,
  loadedCount,
  onLoadMore,
  label = 'Load more',
  className,
  ...props
}: Omit<React.ComponentProps<'div'>, 'children'> & {
  hasMore: boolean;
  loading?: boolean | undefined;
  /** A message when the last load failed. */
  error?: string | undefined;
  /** Shown in the finished line: "All 120 loaded". */
  loadedCount?: number | undefined;
  onLoadMore: () => void;
  label?: string | undefined;
}) {
  return (
    <div
      data-slot="load-more"
      className={cn('flex flex-col items-center gap-2', className)}
      {...props}
    >
      {error ? (
        <p role="alert" className="text-body-sm text-destructive">
          {error}
        </p>
      ) : null}
      {hasMore ? (
        <Button
          type="button"
          variant="outline"
          aria-disabled={loading}
          onClick={() => {
            if (!loading) onLoadMore();
          }}
        >
          {loading ? <Spinner size="sm" label="Loading more" /> : null}
          {/* The label has its own element: page translation replaces bare text and React cannot insert before it (#339). */}
          <span>{loading ? 'Loading' : error ? 'Try again' : label}</span>
        </Button>
      ) : (
        <p role="status" className="text-body-sm text-muted-foreground">
          {loadedCount === undefined ? 'All loaded' : `All ${loadedCount} loaded`}
        </p>
      )}
    </div>
  );
}

export { LoadMore };
