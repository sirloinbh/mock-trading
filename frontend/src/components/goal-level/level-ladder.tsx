// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/goal-level/
import { cn } from '../../lib/utils';
import { levelName, levelPeriod, type LevelStatus } from './level-format';
import { LevelStatusBadge } from './level-status';

/** One level of the ladder. Target and actual are already formatted with their unit, for example "145 kg". */
export type LevelRow = {
  level: number;
  /** YYYY-MM-DD, inclusive. */
  start: string;
  /** YYYY-MM-DD, exclusive (the next level's start). */
  end: string;
  target: string;
  actual?: string | null | undefined;
  status?: LevelStatus | null | undefined;
  late?: boolean | undefined;
};

/**
 * The whole plan from Lv0 to Lv11 as an ordered list (#109). The current level has `aria-current="step"`, and each item
 * has the id `lv<n>` so a link from another app (`/level#lv3`) lands on it. Lv0 is the measured baseline.
 */
export function LevelLadder({
  label,
  rows,
  currentLevel,
  className,
}: {
  /** The goal, for example "Strength and running". Names the list. */
  label: string;
  rows: LevelRow[];
  currentLevel: number;
  className?: string | undefined;
}) {
  return (
    <ol
      data-slot="level-ladder"
      aria-label={label}
      className={cn('flex flex-col gap-2', className)}
    >
      {rows.map((row) => {
        const current = row.level === currentLevel;
        return (
          <li
            key={row.level}
            id={`lv${row.level}`}
            aria-current={current ? 'step' : undefined}
            className={cn(
              'grid scroll-mt-20 grid-cols-[4rem_1fr] gap-x-3 gap-y-1 rounded-lg border p-3 sm:grid-cols-[4rem_1fr_auto] sm:items-center',
              current && 'border-primary ring-1 ring-primary',
            )}
          >
            <span className="text-title tabular-nums">{levelName(row.level)}</span>
            <div className="flex min-w-0 flex-col gap-1">
              <span className="text-body-sm">
                {row.level === 0 ? 'Baseline' : 'Target'}{' '}
                <strong className="font-medium tabular-nums">{row.target}</strong>
                {row.actual != null && row.actual !== '' && (
                  <span className="text-muted-foreground">
                    {' '}
                    · actual <span className="tabular-nums">{row.actual}</span>
                  </span>
                )}
              </span>
              <span className="text-meta text-muted-foreground">
                {levelPeriod(row.start, row.end)}
              </span>
            </div>
            <div className="col-start-2 sm:col-start-3">
              <LevelStatusBadge status={row.status} late={row.late} />
              {current && <span className="sr-only"> (current level)</span>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
