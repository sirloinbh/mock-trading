// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/edit-history/
import type * as React from 'react';

import { cn } from '../../lib/utils';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';

// The saved versions of one long text, such as a journal entry or a portfolio description (Atlas: version-history).
// Newest first as given. Each row says when it was saved (`at`, already formatted for the owner) and, if the app wants,
// what changed (`summary`). The current version is marked in words; every other row has "Restore" (named with its
// time), which the app confirms or runs as it sees fit; `onView` adds "View" to read an old version before restoring.
// For plan changes with old and new values use RevisionHistory instead.
type TextVersion = {
  id: string;
  at: string;
  summary?: string | undefined;
};

function VersionHistory({
  versions,
  currentId,
  onRestore,
  onView,
  busyId,
  label = 'Version history',
  className,
  ...props
}: Omit<React.ComponentProps<'section'>, 'children'> & {
  versions: TextVersion[];
  /** The version that is live now; defaults to the first one. */
  currentId?: string | undefined;
  onRestore: (version: TextVersion) => void;
  onView?: ((version: TextVersion) => void) | undefined;
  /** The version being restored right now; its button is disabled. */
  busyId?: string | undefined;
  label?: string | undefined;
}) {
  const current = currentId ?? versions[0]?.id;
  return (
    <section
      data-slot="version-history"
      aria-label={label}
      className={cn('grid gap-2', className)}
      {...props}
    >
      <h3 className="text-body-sm font-medium">{label}</h3>
      {versions.length === 0 ? (
        <p className="text-body-sm text-muted-foreground">No earlier versions yet.</p>
      ) : (
        <ol className="grid divide-y divide-border rounded-md border">
          {versions.map((version) => {
            const isCurrent = version.id === current;
            return (
              <li
                key={version.id}
                className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-body-sm font-medium">{version.at}</p>
                  {version.summary ? (
                    <p className="text-caption wrap-anywhere text-muted-foreground">
                      {version.summary}
                    </p>
                  ) : null}
                </div>
                {isCurrent ? (
                  <Badge variant="secondary">Current version</Badge>
                ) : (
                  <div className="flex gap-1">
                    {onView ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        aria-label={`View version from ${version.at}`}
                        onClick={() => onView(version)}
                      >
                        View
                      </Button>
                    ) : null}
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      aria-label={`Restore version from ${version.at}`}
                      disabled={busyId === version.id}
                      onClick={() => onRestore(version)}
                    >
                      Restore
                    </Button>
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

export { type TextVersion, VersionHistory };
