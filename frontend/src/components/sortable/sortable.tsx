// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/sortable/
import { GripVerticalIcon } from 'lucide-react';
import * as React from 'react';

import { cn } from '../../lib/utils';
import {
  type Column,
  columnFromPoint,
  findItem,
  indexFromPoint,
  moveBetween,
  type Place,
  sameOrder,
} from './move';

// Reordering by drag and by keyboard, with no drag library (UI Pattern Atlas: sortable-list, kanban-board, drag-and-drop).
// A drag starts only on the grip button, so a card's own links and buttons keep working and a page can still be scrolled
// by touch. The same grip is the keyboard control: Space or Enter picks the item up, the arrow keys move it (Up and Down
// inside a list or column, Left and Right to the next column), Space or Enter drops it, Escape puts it back. Every step is
// announced politely. Both components are controlled: they call `onChange` with the new arrangement once, when the item is dropped by
// pointer or by key. Until then the move is only a draft here, so an app can save each `onChange` (#390).
/** One announced step of a move. `column` is set on a board. */
type SortStep = {
  step: 'picked' | 'moved' | 'dropped' | 'cancelled';
  item: string;
  position: number;
  count: number;
  column?: string | undefined;
};
/** Every text of the two components, for an app in another language. A text left out stays English. */
type SortLabels = {
  /** How to use the grip, read with its name. */
  help?: string | undefined;
  /** The name of an item's grip. */
  grip?: ((item: string) => string) | undefined;
  /** What is announced at each step of a move. */
  announce?: ((step: SortStep) => string) | undefined;
};

const VERBS = {
  picked: 'Picked up',
  moved: 'Moved',
  dropped: 'Dropped',
  cancelled: 'Cancelled, back to',
};
const LABELS = {
  help: 'Press Space to pick up, the arrow keys to move, Space to drop, Escape to cancel.',
  grip: (item: string) => `Reorder ${item}`,
  announce: ({ step, item, position, count, column }: SortStep) =>
    `${VERBS[step]} ${item}, position ${position} of ${count}${column ? ` in ${column}` : ''}.`,
};

/** The shared behavior; the two public components differ only in layout. */
function useBoard<T>({
  columns,
  getId,
  getLabel,
  onChange,
  horizontal,
  labels,
}: {
  columns: Column<T>[];
  getId: (item: T) => string;
  getLabel: (item: T) => string;
  onChange: (next: Column<T>[]) => void;
  horizontal: boolean;
  labels: SortLabels | undefined;
}) {
  const root = React.useRef<HTMLDivElement>(null);
  const [grabbed, setGrabbed] = React.useState<string | null>(null);
  const [draft, setDraft] = React.useState<Column<T>[] | null>(null);
  const [message, setMessage] = React.useState('');
  const shown = draft ?? columns;
  const helpId = React.useId();
  // The newest values for the window listeners of a pointer drag, and the item whose grip must get focus back after a move
  // (a card that changes column is a new element, so React drops its focus).
  const latest = React.useRef({ columns, onChange });
  const draftRef = React.useRef<Column<T>[] | null>(null);
  const focusId = React.useRef<string | null>(null);
  React.useEffect(() => {
    latest.current = { columns, onChange };
  });
  React.useLayoutEffect(() => {
    const id = focusId.current;
    if (id === null) return;
    focusId.current = null;
    const grip = [...(root.current?.querySelectorAll<HTMLElement>('[data-item-id]') ?? [])]
      .find((el) => el.dataset['itemId'] === id)
      ?.querySelector<HTMLElement>('[data-slot="drag-handle"]');
    if (grip && document.activeElement !== grip) grip.focus();
  });

  const say = (id: string, arranged: Column<T>[], step: SortStep['step']) => {
    const place = findItem(arranged, id, getId);
    const item = place ? arranged[place.column]?.items[place.index] : undefined;
    const column = place ? arranged[place.column] : undefined;
    if (!place || !item || !column) return;
    setMessage(
      (labels?.announce ?? LABELS.announce)({
        step,
        item: getLabel(item),
        position: place.index + 1,
        count: column.items.length,
        column: arranged.length > 1 ? column.title : undefined,
      }),
    );
  };

  /** Ends a move. With `commit` a changed arrangement goes to `onChange`; it is returned when it was sent. */
  const settle = (commit: boolean): Column<T>[] | null => {
    const result = draftRef.current;
    draftRef.current = null;
    setGrabbed(null);
    setDraft(null);
    if (!commit || !result || sameOrder(result, latest.current.columns, getId)) return null;
    latest.current.onChange(result);
    return result;
  };

  const drop = (id: string) => say(id, settle(true) ?? latest.current.columns, 'dropped');

  const target = (id: string, x: number, y: number): Place | null => {
    const el = root.current;
    if (!el) return null;
    const cols = [...el.querySelectorAll<HTMLElement>('[data-column]')];
    const column = horizontal
      ? columnFromPoint(
          cols.map((c) => c.getBoundingClientRect()),
          x,
          y,
        )
      : 0;
    const rows = [...(cols[column]?.querySelectorAll<HTMLElement>('[data-item-id]') ?? [])].filter(
      (r) => r.dataset['itemId'] !== id,
    );
    return {
      column,
      index: indexFromPoint(
        rows.map((r) => r.getBoundingClientRect()),
        y,
      ),
    };
  };

  const props = (item: T) => {
    const id = getId(item);
    const picked = grabbed === id;
    return {
      'aria-pressed': picked,
      'aria-describedby': helpId,
      onKeyDown: (event: React.KeyboardEvent) => {
        const key = event.key;
        if (key === ' ' || key === 'Enter') {
          event.preventDefault();
          if (!picked) {
            setGrabbed(id);
            say(id, columns, 'picked');
          } else {
            focusId.current = id;
            drop(id);
          }
        } else if (picked && key === 'Escape') {
          event.preventDefault();
          focusId.current = id;
          settle(false);
          say(id, columns, 'cancelled');
        } else if (picked && key.startsWith('Arrow')) {
          const current = draftRef.current ?? columns;
          const place = findItem(current, id, getId);
          if (!place) return;
          let { column, index } = place;
          if (key === 'ArrowUp') index -= 1;
          else if (key === 'ArrowDown') index += 1;
          else if (horizontal && key === 'ArrowLeft') column -= 1;
          else if (horizontal && key === 'ArrowRight') column += 1;
          else return;
          event.preventDefault();
          if (column < 0 || column >= current.length) return;
          if (
            column === place.column &&
            (index < 0 || index >= (current[column]?.items.length ?? 0))
          )
            return;
          const next = moveBetween(current, place, { column, index });
          draftRef.current = next;
          focusId.current = id;
          setDraft(next);
          say(id, next, 'moved');
        }
      },
      onBlur: (event: React.FocusEvent) => {
        // Going to another control or pressing somewhere else drops the item where it is. Not when the whole window lost focus (the
        // grip is still the active element), nor when a move re-created the card (its new grip is about to get focus).
        if (!picked || focusId.current !== null) return;
        if (document.activeElement !== event.currentTarget) drop(id);
      },
      onPointerDown: (event: React.PointerEvent<HTMLButtonElement>) => {
        if (event.button !== 0) return;
        // A move by keyboard that is still open is dropped first.
        if (draftRef.current && grabbed !== null) drop(grabbed);
        setGrabbed(id);
        // Window listeners, because a card that moves to another column is re-created and would lose pointer capture.
        const move = (e: PointerEvent) => {
          const current = draftRef.current ?? latest.current.columns;
          const to = target(id, e.clientX, e.clientY);
          const from = findItem(current, id, getId);
          if (!to || !from) return;
          const next = moveBetween(current, from, to);
          if (sameOrder(next, current, getId)) return;
          draftRef.current = next;
          focusId.current = id;
          setDraft(next);
        };
        const finish = (commit: boolean) => {
          window.removeEventListener('pointermove', move);
          window.removeEventListener('pointerup', up);
          window.removeEventListener('pointercancel', cancel);
          window.removeEventListener('keydown', escape, { capture: true });
          const result = settle(commit);
          if (result) say(id, result, 'dropped');
        };
        const up = () => finish(true);
        const cancel = () => finish(false);
        // Escape ends the drag, so the release that follows changes nothing (#358). Caught before a dialog around the list sees it.
        const escape = (e: KeyboardEvent) => {
          if (e.key !== 'Escape') return;
          e.preventDefault();
          e.stopPropagation();
          focusId.current = id;
          finish(false);
          say(id, latest.current.columns, 'cancelled');
        };
        window.addEventListener('pointermove', move);
        window.addEventListener('pointerup', up);
        window.addEventListener('pointercancel', cancel);
        window.addEventListener('keydown', escape, { capture: true });
      },
    };
  };

  return { root, shown, grabbed, message, helpId, props };
}

function Grip({ label, className, ...props }: React.ComponentProps<'button'> & { label: string }) {
  return (
    <button
      type="button"
      data-slot="drag-handle"
      aria-label={label}
      className={cn(
        'inline-flex size-11 shrink-0 cursor-grab touch-none items-center justify-center rounded-md text-muted-foreground outline-none select-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring aria-pressed:cursor-grabbing aria-pressed:bg-accent aria-pressed:text-accent-foreground pointer-coarse:size-12',
        className,
      )}
      {...props}
    >
      <GripVerticalIcon aria-hidden="true" className="size-4" />
    </button>
  );
}

function Status({
  id,
  message,
  help = LABELS.help,
}: {
  id: string;
  message: string;
  help: string | undefined;
}) {
  return (
    <>
      <p id={id} className="sr-only">
        {help}
      </p>
      <div role="status" aria-live="polite" className="sr-only">
        {message}
      </div>
    </>
  );
}

// A single list the person can put in order. `getLabel` names an item for the grip button and the announcements.
function SortableList<T>({
  items,
  getId,
  getLabel,
  renderItem,
  onChange,
  label,
  labels,
  className,
}: {
  items: T[];
  getId: (item: T) => string;
  getLabel: (item: T) => string;
  renderItem: (item: T) => React.ReactNode;
  /** Called once with the new order, when an item is dropped. */
  onChange: (items: T[]) => void;
  /** Names the list for screen readers. */
  label: string;
  labels?: SortLabels | undefined;
  className?: string | undefined;
}) {
  const board = useBoard<T>({
    columns: [{ id: 'list', title: label, items }],
    getId,
    getLabel,
    onChange: (next) => onChange(next[0]?.items ?? []),
    horizontal: false,
    labels,
  });
  const list = board.shown[0]?.items ?? [];
  return (
    <div ref={board.root} data-slot="sortable-list" className={className}>
      <Status id={board.helpId} message={board.message} help={labels?.help} />
      <ul aria-label={label} data-column="list" className="m-0 grid list-none gap-2 p-0">
        {list.map((item) => {
          const id = getId(item);
          const p = board.props(item);
          return (
            <li
              key={id}
              data-item-id={id}
              data-dragging={board.grabbed === id}
              className={cn(
                'flex items-center gap-1 rounded-md border bg-card p-1 text-card-foreground',
                board.grabbed === id && 'border-ring shadow-md',
              )}
            >
              <Grip label={(labels?.grip ?? LABELS.grip)(getLabel(item))} {...p} />
              <div className="min-w-0 flex-1 text-body-sm">{renderItem(item)}</div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

// Columns of cards that move inside a column and between columns. Each column is a labelled group (its title is the heading).
function KanbanBoard<T>({
  columns,
  getId,
  getLabel,
  renderCard,
  onChange,
  emptyText = 'Nothing here',
  labels,
  className,
}: {
  columns: Column<T>[];
  getId: (item: T) => string;
  getLabel: (item: T) => string;
  renderCard: (item: T) => React.ReactNode;
  /** Called once with the new arrangement, when a card is dropped. */
  onChange: (columns: Column<T>[]) => void;
  /** Shown in an empty column. */
  emptyText?: string | undefined;
  labels?: SortLabels | undefined;
  className?: string | undefined;
}) {
  const board = useBoard<T>({ columns, getId, getLabel, onChange, horizontal: true, labels });
  return (
    <div
      ref={board.root}
      data-slot="kanban-board"
      className={cn('grid gap-3 md:auto-cols-fr md:grid-flow-col', className)}
    >
      <Status id={board.helpId} message={board.message} help={labels?.help} />
      {board.shown.map((column) => (
        <section
          key={column.id}
          aria-labelledby={`${board.helpId}-${column.id}`}
          className="grid content-start gap-2 rounded-lg bg-muted/40 p-2"
        >
          <h3 id={`${board.helpId}-${column.id}`} className="px-1 text-body-sm font-semibold">
            {column.title}{' '}
            <span className="font-normal text-muted-foreground">({column.items.length})</span>
          </h3>
          <ul
            data-column={column.id}
            className="m-0 grid min-h-14 list-none content-start gap-2 p-0"
          >
            {column.items.length === 0 ? (
              <li className="px-1 py-3 text-body-sm text-muted-foreground">{emptyText}</li>
            ) : null}
            {column.items.map((item) => {
              const id = getId(item);
              const p = board.props(item);
              return (
                <li
                  key={id}
                  data-item-id={id}
                  data-dragging={board.grabbed === id}
                  className={cn(
                    'flex items-start gap-1 rounded-md border bg-card p-1 text-card-foreground',
                    board.grabbed === id && 'border-ring shadow-md',
                  )}
                >
                  <Grip label={(labels?.grip ?? LABELS.grip)(getLabel(item))} {...p} />
                  <div className="min-w-0 flex-1 py-2 text-body-sm">{renderCard(item)}</div>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}

export { KanbanBoard, SortableList };
export type { Column, SortLabels, SortStep };
