// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/touch-actions/
import * as React from 'react';

import { RetryIcon } from '../../lib/icons';
import { cn } from '../../lib/utils';

// Pull a list down from its top to refresh it (Atlas: pull-to-refresh). It works on touch only,
// starts only when what scrolls (the nearest scroll area, or the page) is at its top, and fires `onRefresh` after the pull passes `threshold` px
// (default 64). The status line under the top edge says "Pull to refresh", "Release to refresh" and "Refreshing" in
// words. While `onRefresh` (a promise) runs, the pull is ignored. A "Refresh" button that shows when it has focus gives
// keyboard and screen reader users the same action; do not drop it.
//
// It listens to touch events, not pointer events: the browser takes a vertical drag for scrolling and cancels the pointer
// after a few px. Only a touchmove listener that is not passive can keep the drag, and React's own is passive (#353).
type State = 'idle' | 'pulling' | 'ready' | 'refreshing';

/** Moves under this many px have no direction yet. */
const SLOP = 5;

/** True when a downward drag from `target` has nothing left to scroll: every scroller up to the first one around `area` is at its top. */
function isAtTop(target: EventTarget | null, area: HTMLElement) {
  let node = target instanceof Element ? target : area;
  while (node !== document.body && node.parentElement) {
    if (node.scrollTop > 0) return false;
    const scrolls =
      node.scrollHeight > node.clientHeight &&
      /auto|scroll/.test(window.getComputedStyle(node).overflowY);
    if (scrolls && node.contains(area)) return true;
    node = node.parentElement;
  }
  return (document.scrollingElement?.scrollTop ?? 0) <= 0;
}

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
  // The finger that may pull. `pulling` turns true once it has moved down, and from then on the page does not scroll.
  const drag = React.useRef<{ x: number; y: number; pulling: boolean } | null>(null);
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

  // No dependency list: the listeners read this render's state, and the drag itself lives in the ref.
  React.useEffect(() => {
    const node = area.current;
    if (!node) return;
    const stop = () => {
      drag.current = null;
      if (!refreshing) setPull(0);
    };
    const onStart = (event: TouchEvent) => {
      const touch = event.touches[0];
      if (!touch || event.touches.length > 1) stop();
      else if (!refreshing && isAtTop(event.target, node))
        drag.current = { x: touch.clientX, y: touch.clientY, pulling: false };
    };
    const onMove = (event: TouchEvent) => {
      const touch = event.touches[0];
      const from = drag.current;
      if (!touch || !from) return;
      const down = touch.clientY - from.y;
      if (!from.pulling) {
        const across = Math.abs(touch.clientX - from.x);
        if (Math.max(Math.abs(down), across) < SLOP) return;
        // Up or sideways, or already a scroll: this drag belongs to the browser or to the row under the finger.
        if (down <= across || !event.cancelable) {
          drag.current = null;
          return;
        }
        from.pulling = true;
      }
      event.preventDefault();
      setPull(Math.min(Math.max(down, 0) * 0.5, threshold * 1.5));
    };
    const onEnd = () => {
      if (!drag.current) return;
      drag.current = null;
      if (pull >= threshold) void run();
      else setPull(0);
    };
    node.addEventListener('touchstart', onStart, { passive: true });
    node.addEventListener('touchmove', onMove, { passive: false });
    node.addEventListener('touchend', onEnd);
    node.addEventListener('touchcancel', stop);
    return () => {
      node.removeEventListener('touchstart', onStart);
      node.removeEventListener('touchmove', onMove);
      node.removeEventListener('touchend', onEnd);
      node.removeEventListener('touchcancel', stop);
    };
  });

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
      className={cn('relative overscroll-y-contain', className)}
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
          {/* The text has its own element: page translation replaces bare text, and React cannot insert the icon before it then (#340). */}
          <span>{text}</span>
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
