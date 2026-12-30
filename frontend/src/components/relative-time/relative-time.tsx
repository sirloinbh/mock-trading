// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/relative-time/
import { useEffect, useState } from 'react';

import { formatDateTime, formatRelative } from '../../lib/format';
import { Tooltip, TooltipProvider } from '../ui/tooltip';

// A recent time the same way in every app (#326): "3 min ago" in a list, history or comment, with the full date and
// time in a tooltip. It is a <time> element with a machine-readable `dateTime`, and it refreshes itself every minute.
// The tooltip shows on pointer hover only (a plain <time> is not a tab stop, so a long list keeps a short tab order);
// screen readers read the full date after the relative text. The full date is never the only place for a fact the
// person needs: show it on the detail page.

const MINUTE = 60_000;

function RelativeTime({
  date,
  className,
}: {
  date: Date | string | number;
  className?: string | undefined;
}) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), MINUTE);
    return () => clearInterval(id);
  }, []);

  const moment = new Date(date);
  if (Number.isNaN(moment.getTime())) return null;

  return (
    <TooltipProvider>
      <Tooltip content={formatDateTime(moment)}>
        <time data-slot="relative-time" dateTime={moment.toISOString()} className={className}>
          {formatRelative(moment, now)}
          <span className="sr-only">, {formatDateTime(moment)}</span>
        </time>
      </Tooltip>
    </TooltipProvider>
  );
}

export { RelativeTime };
