// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/touch-actions/
import * as React from 'react';

import { RetryIcon } from '../../lib/icons';
import { cn } from '../../lib/utils';

// Pull a list down from its top to refresh it (Atlas: pull-to-refresh). It works on touch only (pointer type "touch" or
// "pen"), starts only when the scroll area is at its top, and fires `onRefresh` after the pull passes `threshold` px
// (default 64). The status line under the top edge says "Pull to refresh", "Release to refresh" and "Refreshing" in
// words. While `onRefresh` (a promise) runs, the pull is ignored. A "Refresh" button that shows when it has focus gives
// keyboard and screen reader users the same action; do not drop it.
type State = 'idle' | 'pulling' | 'ready' | 'refreshing';

function PullToRefresh({
  onRefresh,
  threshold = 64,
  children,
  className,
  ...props
}: Omit<React.ComponentProps<'div'>, 'onChange'> & {
  onRefresh: () => Promise<unknown> | void;
  threshold?: number | undefined;
}) {
  const [pull, setPull] = React.useState(0);
  const [refreshing, setRefreshing] = React.useState(false);
  const start = React.useRef<number | null>(null);
  const area = React.useRef<HTMLDivElement>(null);

  const run = async () => {
    setRefreshing(true);
    try {
      await onRefresh();
    } finally {
      setRefreshing(false);
      setPull(0);
    }
  };

  const state: State = refreshing
    ? 'refreshing'
    : pull >= threshold
      ? 'ready'
      : pull > 0
        ? 'pulling'
        : 'idle';
  const text = {
    idle: '',
    pulling: 'Pull to refresh',
    ready: 'Release to refresh',
    refreshing: 'Refreshing',
  }[state];

  return (
    <div
      ref={area}
      data-slot="pull-to-refresh"
      data-state={state}
      className={cn('relative', className)}
      onPointerDown={(event) => {
        if (event.pointerType === 'mouse' || refreshing) return;
        if ((area.current?.scrollTop ?? 0) > 0) return;
        start.current = event.clientY;
      }}
      onPointerMove={(event) => {
        if (start.current === null) return;
        const distance = event.clientY - start.current;
        setPull(distance > 0 ? Math.min(distance * 0.5, threshold * 1.5) : 0);
      }}
      onPointerUp={() => {
        if (start.current === null) return;
        start.current = null;
        if (pull >= threshold) void run();
        else setPull(0);
      }}
      onPointerCancel={() => {
        start.current = null;
        setPull(0);
      }}
      {...props}
    >
      <div
        className="flex min-h-6 items-center justify-center gap-2 text-caption text-muted-foreground"
        style={{ height: refreshing ? 32 : pull }}
      >
        <p role="status" className="flex items-center gap-2 overflow-hidden">
          {state !== 'idle' ? (
            <RetryIcon
              aria-hidden
              className={cn('size-4', refreshing && 'motion-safe:animate-spin')}
            />
          ) : null}
          {text}
        </p>
      </div>
      <button
        type="button"
        onClick={() => {
          if (!refreshing) void run();
        }}
        aria-disabled={refreshing}
        className="sr-only focus:not-sr-only focus:m-2 focus:inline-flex focus:min-h-10 focus:items-center focus:rounded-md focus:border focus:px-3 focus:text-body-sm"
      >
        Refresh
      </button>
      {children}
    </div>
  );
}

export { PullToRefresh };
