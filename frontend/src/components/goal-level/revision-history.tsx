// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/goal-level/
import { formatDate } from '../../lib/format';
import { cn } from '../../lib/utils';
import { BusyButton } from '../busy-button/busy-button';
import { levelName } from './level-format';

/** One plan change. `from` and `to` are formatted values, for example "160 kg" and "170 kg". */
export type PlanRevision = {
  id: string | number;
  /** YYYY-MM-DD */
  date: string;
  /** The plan version this change created; version 1 is the original plan. */
  version: number;
  /** The level it changes, or null for a change to the whole goal (final value, curve, dates). */
  level: number | null;
  /** What changed, for example "Target" or "Final value". */
  field: string;
  from: string;
  to: string;
  reason: string;
};

/**
 * The plan's change history, newest first as given (#109). Old values stay visible, so the original plan can be
 * compared with the current one. `onReplan` adds the re-plan action, which the app runs only when the owner presses it.
 */
export function RevisionHistory({
  revisions,
  onReplan,
  replanLabel = 'Re-plan from the latest result',
  busy = false,
  className,
}: {
  revisions: PlanRevision[];
  onReplan?: (() => void) | undefined;
  replanLabel?: string | undefined;
  busy?: boolean | undefined;
  className?: string | undefined;
}) {
  return (
    <section
      data-slot="revision-history"
      aria-label="Plan changes"
      className={cn('flex flex-col gap-3', className)}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-title">Plan changes</h3>
        {onReplan && (
          <BusyButton variant="outline" onClick={onReplan} busy={busy}>
            {replanLabel}
          </BusyButton>
        )}
      </div>
      {revisions.length === 0 ? (
        <p className="text-body-sm text-muted-foreground">
          No changes yet. This is the original plan (version 1).
        </p>
      ) : (
        <ol className="flex flex-col gap-2">
          {revisions.map((r) => (
            <li key={r.id} className="flex flex-col gap-1 rounded-lg border p-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="text-body-sm font-medium">
                  {r.level === null ? 'Whole goal' : levelName(r.level)} · {r.field}
                </span>
                <span className="text-meta text-muted-foreground">
                  {formatDate(r.date)} · version {r.version}
                </span>
              </div>
              <p className="text-body-sm">
                <del className="text-muted-foreground tabular-nums">{r.from}</del>
                <span aria-hidden> → </span>
                <span className="sr-only"> changed to </span>
                <ins className="tabular-nums no-underline">{r.to}</ins>
              </p>
              <p className="text-caption text-muted-foreground">{r.reason}</p>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
