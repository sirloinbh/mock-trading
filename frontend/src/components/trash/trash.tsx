// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/trash/
import { type ReactNode, useState } from 'react';

import { DeleteIcon, RetryIcon } from '../../lib/icons';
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

  if (items.length === 0) {
    return (
      <EmptyState data-pattern="trash" role="status" icon={<DeleteIcon />} title={emptyTitle} />
    );
  }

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
          onClick={() => setForever(item)}
        >
          <DeleteIcon aria-hidden />
          Delete forever
        </Button>
      </ListItemActions>
    </ListItem>
  ));

  return (
    <div data-pattern="trash" className={className}>
      {onEmpty ? (
        <div className="mb-3 flex justify-end">
          <Button type="button" variant="outline" size="sm" onClick={() => setEmptying(true)}>
            Empty trash
          </Button>
        </div>
      ) : null}
      <List aria-label={ariaLabel}>{rows}</List>
      <ConfirmDialog
        open={forever !== null}
        onOpenChange={(open) => !open && setForever(null)}
        title={forever ? `Delete ${forever.label} forever?` : 'Delete forever?'}
        confirmLabel="Delete forever"
        onConfirm={() => (forever ? onDeleteForever(forever) : undefined)}
      />
      {onEmpty ? (
        <ConfirmDialog
          open={emptying}
          onOpenChange={setEmptying}
          title={`Delete ${items.length} ${items.length === 1 ? 'item' : 'items'} forever?`}
          confirmLabel="Empty trash"
          onConfirm={onEmpty}
        />
      ) : null}
    </div>
  );
}

export { TrashList };
export type { TrashItem, TrashListProps };
