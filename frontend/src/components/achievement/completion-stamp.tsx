// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/achievement/
import type * as React from 'react';

import { cn } from '../../lib/utils';

// A rotated "Done" stamp for a finished goal, level or task list (UI Pattern Atlas: completion-stamp). It is a still mark: the
// rotation is part of the look, not an animation. The word is real text (default "Done") and `date` can follow it. Keep it
// at 12px or more. Place it beside or over a card's corner with your own positioning classes.
function CompletionStamp({
  label = 'Done',
  date,
  className,
  ...props
}: Omit<React.ComponentProps<'span'>, 'children'> & {
  label?: string | undefined;
  /** Already formatted, shown under the label. */
  date?: string | undefined;
}) {
  return (
    <span
      data-slot="completion-stamp"
      className={cn(
        'inline-flex -rotate-6 flex-col items-center rounded-md border-2 border-success px-3 py-1 text-success select-none',
        className,
      )}
      {...props}
    >
      <span className="text-body-sm font-bold tracking-wider uppercase">{label}</span>
      {date ? <span className="text-xs">{date}</span> : null}
    </span>
  );
}

export { CompletionStamp };
