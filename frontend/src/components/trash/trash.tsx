// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/trash/
import { type ReactNode, useRef, useState } from 'react';

import { DeleteIcon, RetryIcon } from '../../lib/icons';
import { cn } from '../../lib/utils';
import { List, ListItem, ListItemActions } from '../list/list';
import { Button } from '../ui/button';
import { ConfirmDialog } from '../ui/confirm-dialog';
import { EmptyState } from '../ui/empty-state';
import { daysLeft, keptText } from './trash-days';

// Trash (UI Pattern Atlas): a deleted record is kept for `retentionDays` (30 by default) and can be restored. This is the screen part;
// docs/trash-recipe.md describes the soft delete, the restore and the purge job the backend needs. `TrashList` lists the deleted records with how
// long each one is still kept, a Restore button, and Delete forever (asks first). `onEmpty` adds Empty trash (asks first). Prefer this, with an
// undo toast right after the delete (`toastWithUndo`), over `TypeToConfirm`: type-to-confirm is for an action that really cannot be undone.

type TrashItem = {
  id: string;
  /** What the person knows the record by: "Bench press", "Lunch 12,000 KRW". */
  label: string;
  deletedAt: string | Date;
};

type TrashListProps = {
  items: TrashItem[];
  onRestore: (item: TrashItem) => void | Promise<unknown>;
  onDeleteForever: (item: TrashItem) => void | Promise<unknown>;
  /** Present: shows Empty trash, which asks first and then calls it. */
  onEmpty?: (() => void | Promise<unknown>) | undefined;
  retentionDays?: number | undefined;
  /** Used for the daily count, so a test or a story can fix the date. */
  now?: Date | undefined;
  'aria-label'?: string | undefined;
  emptyTitle?: string | undefined;
  className?: string | undefined;
};

function TrashList({
  items,
  onRestore,
  onDeleteForever,
  onEmpty,
  retentionDays = 30,
  now,
  'aria-label': ariaLabel = 'Trash',
  emptyTitle = 'Trash is empty',
  className,
}: TrashListProps) {
  const [forever, setForever] = useState<TrashItem | null>(null);
  const [emptying, setEmptying] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Where focus goes when a dialog closes: the button that opened it, or the whole trash once the record is gone (#374).
  const root = useRef<HTMLDivElement>(null);
  const returnTo = useRef<HTMLElement>(null);

  const restore = (item: TrashItem) => {
    if (busyId) return;
    const result = onRestore(item);
    if (!(result instanceof Promise)) return;
    setBusyId(item.id);
    const done = () => setBusyId(null);
    result.then(done, (error: unknown) => {
      console.error('TrashList: onRestore failed', error);
      done();
    });
  };

  const rows: ReactNode = items.map((item) => (
    <ListItem key={item.id}>
      <span className="min-w-0 flex-1">
        <span className="block truncate">{item.label}</span>
        <span className="block text-caption text-muted-foreground">
          {keptText(daysLeft(item.deletedAt, retentionDays, now))}
        </span>
      </span>
      <ListItemActions>
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-label={`Restore ${item.label}`}
          aria-disabled={busyId !== null || undefined}
          onClick={() => restore(item)}
        >
          <RetryIcon aria-hidden />
          Restore
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          aria-label={`Delete ${item.label} forever`}
          onClick={(event) => {
            returnTo.current = event.currentTarget;
            setForever(item);
          }}
        >
          <DeleteIcon aria-hidden />
          Delete forever
        </Button>
      </ListItemActions>
    </ListItem>
  ));

  return (
    <div
      ref={root}
      data-pattern="trash"
      role="group"
      aria-label={ariaLabel}
      tabIndex={-1}
      className={cn(
        'rounded-md outline-none focus-visible:ring-[3px] focus-visible:ring-ring',
        className,
      )}
    >
      {onEmpty && items.length > 0 ? (
        <div className="mb-3 flex justify-end">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={(event) => {
              returnTo.current = event.currentTarget;
              setEmptying(true);
            }}
          >
            Empty trash
          </Button>
        </div>
      ) : null}
      {items.length > 0 ? (
        <List aria-label={ariaLabel}>{rows}</List>
      ) : (
        <EmptyState role="status" icon={<DeleteIcon />} title={emptyTitle} />
      )}
      <ConfirmDialog
        open={forever !== null}
        onOpenChange={(open) => !open && setForever(null)}
        title={forever ? `Delete ${forever.label} forever?` : 'Delete forever?'}
        confirmLabel="Delete forever"
        returnFocusRef={returnTo}
        onConfirm={() => {
          returnTo.current = root.current;
          return forever ? onDeleteForever(forever) : undefined;
        }}
      />
      {onEmpty ? (
        <ConfirmDialog
          open={emptying}
          onOpenChange={setEmptying}
          title={
            items.length > 0
              ? `Delete ${items.length} ${items.length === 1 ? 'item' : 'items'} forever?`
              : 'Empty trash'
          }
          confirmLabel="Empty trash"
          returnFocusRef={returnTo}
          onConfirm={() => {
            returnTo.current = root.current;
            return onEmpty();
          }}
        />
      ) : null}
    </div>
  );
}

export { TrashList };
export type { TrashItem, TrashListProps };
