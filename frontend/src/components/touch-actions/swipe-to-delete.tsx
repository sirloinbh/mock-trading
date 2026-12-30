// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/touch-actions/
import * as React from 'react';

import { DeleteIcon } from '../../lib/icons';
import { cn } from '../../lib/utils';

// A list row that reveals a Delete button when it is dragged to the left (Atlas: swipe-to-delete). The button is in
// the page all the time, so a keyboard or screen reader user reaches it by Tab: focusing it slides the row open. Only a
// row with a visible Delete of its own (`hasOwnDelete`) leaves it out while closed. A drag
// past half the button's width keeps the row open; a shorter one closes it again. The row only deletes when the
// button is pressed; follow it with `toastWithUndo` so a slip is cheap to undo. Dragging is horizontal only
// (`touch-action: pan-y`), so the page still scrolls.
const REVEAL = 88;
// How far a press must move sideways before it counts as a drag (and the pointer is captured).
const DRAG_START = 8;

function SwipeToDelete({
  children,
  onDelete,
  deleteLabel = 'Delete',
  itemLabel,
  hasOwnDelete = false,
  className,
  ...props
}: Omit<React.ComponentProps<'div'>, 'onDelete'> & {
  onDelete: () => void;
  deleteLabel?: string | undefined;
  /** Names the row for the Delete button: "Delete Lunch". */
  itemLabel: string;
  /**
   * Set it when the row content shows a Delete button of its own. The button behind the closed row is then out of the
   * tab order and not read, so each row has one Delete; a drag still opens the row and the button works as usual (#463).
   */
  hasOwnDelete?: boolean | undefined;
}) {
  const [offset, setOffset] = React.useState(0);
  const [dragging, setDragging] = React.useState(false);
  const [focused, setFocused] = React.useState(false);
  const drag = React.useRef<{ x: number; y: number; from: number; active: boolean } | null>(null);
  const shown = focused ? REVEAL : offset;

  const release = () => {
    const current = drag.current;
    if (!current) return;
    drag.current = null;
    if (!current.active) return;
    setDragging(false);
    setOffset((value) => (value > REVEAL / 2 ? REVEAL : 0));
  };

  return (
    <div
      data-slot="swipe-to-delete"
      className={cn('relative overflow-hidden', className)}
      {...props}
    >
      <div
        className="absolute inset-y-0 right-0 flex"
        style={{ width: REVEAL }}
        inert={hasOwnDelete && shown === 0}
      >
        <button
          type="button"
          onClick={onDelete}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          aria-label={`${deleteLabel} ${itemLabel}`}
          className="flex w-full cursor-pointer items-center justify-center gap-2 bg-destructive text-body-sm font-medium text-destructive-foreground outline-none focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-destructive-foreground focus-visible:outline-solid"
        >
          <DeleteIcon aria-hidden className="size-4" />
          {deleteLabel}
        </button>
      </div>
      <div
        data-slot="swipe-to-delete-row"
        data-open={shown > 0 || undefined}
        className={cn(
          'relative bg-background',
          !dragging && 'transition-transform motion-reduce:transition-none',
        )}
        style={{ transform: `translateX(${-shown}px)`, touchAction: 'pan-y' }}
        onPointerDown={(event) => {
          // No capture yet: capturing here would retarget the release and swallow clicks on a button, link or input
          // inside the row. The drag starts at the first clear horizontal move.
          drag.current = { x: event.clientX, y: event.clientY, from: offset, active: false };
        }}
        onPointerMove={(event) => {
          const current = drag.current;
          if (!current) return;
          if (!current.active) {
            const dx = Math.abs(event.clientX - current.x);
            const dy = Math.abs(event.clientY - current.y);
            if (dx < DRAG_START || dx <= dy) return;
            current.active = true;
            // Capture so a release outside the row still ends the drag (a mouse is not captured on its own).
            try {
              event.currentTarget.setPointerCapture?.(event.pointerId);
            } catch {
              // The pointer is already gone; the drag then ends with pointercancel.
            }
            setDragging(true);
          }
          const next = current.from + (current.x - event.clientX);
          setOffset(Math.max(0, Math.min(REVEAL, next)));
        }}
        onPointerUp={release}
        onPointerCancel={release}
        onPointerLeave={() => {
          // A press that never became a drag has no capture: forget it once the pointer leaves the row.
          if (drag.current && !drag.current.active) drag.current = null;
        }}
        onLostPointerCapture={release}
      >
        {children}
      </div>
    </div>
  );
}

export { SwipeToDelete };
