// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/achievement/
import { AwardIcon } from 'lucide-react';
import type * as React from 'react';

import { LockedIcon } from '../../lib/icons';
import { cn } from '../../lib/utils';

// A milestone the person has earned or not yet (UI Pattern Atlas: achievement-badge). The state is written ("Earned" with the
// date, or "Locked"), and the earned one is also drawn solid and the locked one dashed, so color is never the only signal.
// There is no animation. Put several in a list or grid; each is one `article` with its own name.
function AchievementBadge({
  title,
  description,
  earned,
  date,
  className,
  ...props
}: Omit<React.ComponentProps<'article'>, 'title'> & {
  title: string;
  description?: string | undefined;
  earned: boolean;
  /** When it was earned, already formatted (for example "Dec 5"). Shown only for an earned badge. */
  date?: string | undefined;
}) {
  const Icon = earned ? AwardIcon : LockedIcon;
  return (
    <article
      data-slot="achievement-badge"
      data-earned={earned}
      className={cn(
        'flex min-h-11 items-center gap-3 rounded-md border bg-card p-3 text-card-foreground',
        earned ? 'border-solid border-success' : 'border-dashed text-muted-foreground',
        className,
      )}
      {...props}
    >
      <span
        aria-hidden="true"
        className={cn(
          'flex size-10 shrink-0 items-center justify-center rounded-full',
          earned ? 'bg-success text-success-foreground' : 'bg-muted text-muted-foreground',
        )}
      >
        <Icon className="size-5" />
      </span>
      <div className="min-w-0">
        <h3 className="text-body-sm font-semibold break-keep">{title}</h3>
        {description ? <p className="text-body-sm text-muted-foreground">{description}</p> : null}
        <p className="text-body-sm">{earned ? (date ? `Earned ${date}` : 'Earned') : 'Locked'}</p>
      </div>
    </article>
  );
}

export { AchievementBadge };
