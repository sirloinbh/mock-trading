// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/update-prompt/
import { useState } from 'react';

import { RetryIcon } from '../../lib/icons';
import { type UpdateCheckOptions, useUpdateCheck } from '../../lib/use-update-check';
import { cn } from '../../lib/utils';
import { Button } from '../ui/button';

// "A new version is ready" with "Reload" (#322). An open tab keeps the old bundle after a deploy, and a lazy page chunk may be gone, which
// ends in the error screen (#312). The prompt lets people reload when it suits them. It is shown once per new version: "Later" hides it
// until the next deploy. `AppShell` mounts it under the top bar, so apps need no code. `version` forces the prompt (stories, tests).

function UpdatePrompt({
  version,
  onReload = () => window.location.reload(),
  className,
  ...check
}: UpdateCheckOptions & {
  /** A new version's id; when set, no check runs and this one is shown. */
  version?: string | undefined;
  onReload?: (() => void) | undefined;
  className?: string | undefined;
}) {
  const found = useUpdateCheck({
    ...check,
    enabled: version === undefined && check.enabled !== false,
  });
  const latest = version ?? found;
  const [dismissed, setDismissed] = useState<string | undefined>();
  if (!latest || latest === dismissed) return null;
  return (
    <div
      role="status"
      data-slot="update-prompt"
      className={cn(
        'flex flex-wrap items-center justify-center gap-x-3 gap-y-1 border-b bg-primary/10 px-[max(var(--page-x),env(safe-area-inset-left))] py-1 text-body-sm text-foreground',
        className,
      )}
    >
      <RetryIcon className="size-4 shrink-0" aria-hidden />
      <span>A new version is ready</span>
      <span className="flex items-center gap-1">
        <Button size="sm" onClick={onReload}>
          Reload
        </Button>
        <Button size="sm" variant="ghost" onClick={() => setDismissed(latest)}>
          Later
        </Button>
      </span>
    </div>
  );
}

export { UpdatePrompt };
