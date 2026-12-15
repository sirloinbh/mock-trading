// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/touch-actions/
import * as React from 'react';

import { DeleteIcon } from '../../lib/icons';
import { cn } from '../../lib/utils';

// A list row that reveals a Delete button when it is dragged to the left (Atlas: swipe-to-delete). The button is in
// the page all the time, so a keyboard or screen reader user reaches it by Tab: focusing it slides the row open. A drag
// past half the button's width keeps the row open; a shorter one closes it again. The row only deletes when the
// button is pressed; follow it with `toastWithUndo` so a slip is cheap to undo. Dragging is horizontal only
// (`touch-action: pan-y`), so the page still scrolls.
const REVEAL = 88;

function SwipeToDelete({
  children,
  onDelete,
  deleteLabel = 'Delete',
  itemLabel,
  className,
  ...props
}: Omit<React.ComponentProps<'div'>, 'onDelete'> & {
  onDelete: () => void;
  deleteLabel?: string | undefined;
  /** Names the row for the Delete button: "Delete Lunch". */
  itemLabel: string;
}) {
  const [offset, setOffset] = React.useState(0);
  const [dragging, setDragging] = React.useState(false);
  const [focused, setFocused] = React.useState(false);
  const drag = React.useRef<{ x: number; from: number } | null>(null);
  const shown = focused ? REVEAL : offset;

  const release = () => {
    if (!drag.current) return;
    drag.current = null;
    setDragging(false);
    setOffset((value) => (value > REVEAL / 2 ? REVEAL : 0));
  };

  return (
    <div
      data-slot="swipe-to-delete"
      className={cn('relative overflow-hidden', className)}
      {...props}
    >
      <div className="absolute inset-y-0 right-0 flex" style={{ width: REVEAL }}>
        <button
          type="button"
          onClick={onDelete}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          aria-label={`${deleteLabel} ${itemLabel}`}
          className="flex w-full cursor-pointer items-center justify-center gap-2 bg-destructive text-body-sm font-medium text-destructive-foreground outline-none focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-inset"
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
          // Capture the pointer so a release outside the row still ends the drag (a mouse is not captured on its own).
          try {
            event.currentTarget.setPointerCapture?.(event.pointerId);
          } catch {
            // The pointer is already gone; the drag then ends with pointercancel.
          }
          drag.current = { x: event.clientX, from: offset };
          setDragging(true);
        }}
        onPointerMove={(event) => {
          if (!drag.current) return;
          const next = drag.current.from + (drag.current.x - event.clientX);
          setOffset(Math.max(0, Math.min(REVEAL, next)));
        }}
        onPointerUp={release}
        onPointerCancel={release}
        onLostPointerCapture={release}
      >
        {children}
      </div>
    </div>
  );
}

export { SwipeToDelete };
