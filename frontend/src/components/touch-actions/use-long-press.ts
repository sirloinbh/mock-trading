// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/touch-actions/
import type * as React from 'react';
import { useCallback, useEffect, useRef } from 'react';

// Press and hold for an extra action (Atlas: long-press). Spread the result on the element:
//   <li {...useLongPress({ onLongPress: openMenu })}>
// The press counts after `delay` ms (default 500) if the pointer stays within `tolerance` px (default 10); a move
// farther than that (a scroll or a swipe) cancels it. A long press is never the only way: the same action must also be
// reachable with a visible control (a "More" button) so keyboard, switch and screen reader users can use it. The
// browser's own touch callout is switched off on the element so it does not fight the press.
type LongPressOptions = {
  onLongPress: (event: React.PointerEvent<HTMLElement>) => void;
  delay?: number | undefined;
  tolerance?: number | undefined;
};

function useLongPress({ onLongPress, delay = 500, tolerance = 10 }: LongPressOptions) {
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const start = useRef({ x: 0, y: 0 });
  const cancel = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = undefined;
  }, []);
  // A press that is still running when the element goes away must not fire.
  useEffect(() => cancel, [cancel]);
  return {
    onPointerDown: (event: React.PointerEvent<HTMLElement>) => {
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      start.current = { x: event.clientX, y: event.clientY };
      cancel();
      timer.current = setTimeout(() => {
        timer.current = undefined;
        onLongPress(event);
      }, delay);
    },
    onPointerMove: (event: React.PointerEvent<HTMLElement>) => {
      if (timer.current === undefined) return;
      if (Math.hypot(event.clientX - start.current.x, event.clientY - start.current.y) > tolerance)
        cancel();
    },
    onPointerUp: cancel,
    onPointerCancel: cancel,
    onPointerLeave: cancel,
    onContextMenu: (event: React.MouseEvent<HTMLElement>) => event.preventDefault(),
    style: { WebkitTouchCallout: 'none' } as React.CSSProperties,
  };
}

export { type LongPressOptions, useLongPress };
