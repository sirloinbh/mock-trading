// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/edit-history/
import type * as React from 'react';

import { AlertBanner } from '../ui/alert-banner';
import { Button } from '../ui/button';

// Shown when a save finds that the record changed somewhere else in the meantime, for example in a second tab (Atlas:
// edit-conflict). Nothing is overwritten silently: the owner either loads the other version (their unsaved edit is
// lost, so say so in the app's own copy when it matters) or keeps theirs and overwrites it. The app detects the
// conflict (a version or `updatedAt` check that the server answers with 409) and decides what each button does.
// Screen readers hear it at once (role alert, from AlertBanner).
function EditConflictNotice({
  changedAt,
  onLoadTheirs,
  onKeepMine,
  busy = false,
  className,
  ...props
}: Omit<React.ComponentProps<'div'>, 'children' | 'role'> & {
  /** When the other change was saved, already formatted ("14:30"); not shown when not set. */
  changedAt?: string | undefined;
  onLoadTheirs: () => void;
  onKeepMine: () => void;
  busy?: boolean | undefined;
}) {
  return (
    <AlertBanner
      data-slot="edit-conflict-notice"
      className={className}
      action={
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="sm" disabled={busy} onClick={onLoadTheirs}>
            Load their version
          </Button>
          <Button type="button" size="sm" disabled={busy} onClick={onKeepMine}>
            Keep mine and overwrite
          </Button>
        </div>
      }
      {...props}
    >
      {changedAt
        ? `This was changed somewhere else at ${changedAt}, after you opened it.`
        : 'This was changed somewhere else after you opened it.'}{' '}
      Your edit has not been saved.
    </AlertBanner>
  );
}

export { EditConflictNotice };
