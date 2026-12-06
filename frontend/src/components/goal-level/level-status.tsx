// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/goal-level/
import { Badge } from '../ui/badge';
import { type LevelStatus, STATUS_TEXT } from './level-format';

const VARIANT: Record<LevelStatus, 'default' | 'success' | 'warning' | 'destructive'> = {
  over: 'default',
  met: 'success',
  partial: 'warning',
  missed: 'destructive',
};

/**
 * The status of a level as a badge, with a second "Late" badge when it was reached after its end date.
 * Without a status it shows "Not recorded", so an empty level never looks missed.
 */
export function LevelStatusBadge({
  status,
  late = false,
}: {
  status?: LevelStatus | null | undefined;
  late?: boolean | undefined;
}) {
  return (
    <span data-slot="level-status" className="inline-flex flex-wrap items-center gap-1">
      {status ? (
        <Badge variant={VARIANT[status]}>{STATUS_TEXT[status]}</Badge>
      ) : (
        <Badge variant="outline">Not recorded</Badge>
      )}
      {late && <Badge variant="outline">Late</Badge>}
    </span>
  );
}
