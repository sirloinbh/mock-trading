// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/goal-level/
import { useId } from 'react';

import { DeleteIcon, EditIcon } from '../../lib/icons';
import { cn } from '../../lib/utils';
import { Checkbox } from '../ui/checkbox';
import { IconButton } from '../ui/icon-button';
import { Label } from '../ui/label';
import type { LevelStatus } from './level-format';
import { LevelStatusBadge } from './level-status';

/**
 * A smaller goal inside a level. A done/not-done item has no `target`; a measured one shows its target, actual and
 * status, which the app computes like a level's (ADR-0032 section 6).
 */
export type SubGoal = {
  id: string | number;
  title: string;
  done: boolean;
  target?: string | undefined;
  actual?: string | null | undefined;
  status?: LevelStatus | null | undefined;
};

/** A 12-week plan or a review week of a level, for example "Plan 1 · Jan 1 to Mar 24". */
export type SubGoalGroup = { key: string; title: string; goals: SubGoal[] };

type RowActions = {
  onToggle?: ((id: SubGoal['id'], done: boolean) => void) | undefined;
  /** Adds an Edit button to every row. */
  onEdit?: ((id: SubGoal['id']) => void) | undefined;
  /** Adds a Delete button to every row. It does not ask first: open a `ConfirmDialog`, or delete and offer Undo. */
  onDelete?: ((id: SubGoal['id']) => void) | undefined;
};

function SubGoalItem({ goal, onToggle, onEdit, onDelete }: RowActions & { goal: SubGoal }) {
  const id = useId();
  return (
    <li className="flex items-center gap-1 py-2">
      <div className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <div className="flex min-h-10 items-center gap-3 pointer-coarse:min-h-12">
          <Checkbox
            id={id}
            checked={goal.done}
            disabled={!onToggle}
            onCheckedChange={(checked) => onToggle?.(goal.id, checked === true)}
          />
          <Label
            htmlFor={id}
            className={cn(
              'cursor-pointer leading-snug',
              goal.done && 'text-muted-foreground line-through',
            )}
          >
            {goal.title}
          </Label>
        </div>
        {goal.target !== undefined && (
          <div className="flex flex-wrap items-center gap-2 pl-7 text-meta text-muted-foreground">
            <span className="tabular-nums">
              {/* One string, not several: page translation replaces bare text, and React cannot remove a part of it then (#340). */}
              {`Target ${goal.target}${goal.actual ? ` · actual ${goal.actual}` : ''}`}
            </span>
            <LevelStatusBadge status={goal.status} />
          </div>
        )}
      </div>
      {onEdit ? (
        <IconButton type="button" label={`Edit ${goal.title}`} onClick={() => onEdit(goal.id)}>
          <EditIcon aria-hidden />
        </IconButton>
      ) : null}
      {onDelete ? (
        <IconButton type="button" label={`Delete ${goal.title}`} onClick={() => onDelete(goal.id)}>
          <DeleteIcon aria-hidden />
        </IconButton>
      ) : null}
    </li>
  );
}

/** The sub-goals of a level grouped by 12-week plan and review week (#109). Without `onToggle` the marks are read-only. */
export function SubGoalList({
  groups,
  className,
  ...actions
}: RowActions & {
  groups: SubGoalGroup[];
  className?: string | undefined;
}) {
  return (
    <div data-slot="sub-goal-list" className={cn('flex flex-col gap-4', className)}>
      {groups.map((group) => {
        const done = group.goals.filter((g) => g.done).length;
        return (
          <section key={group.key} aria-label={group.title} className="flex flex-col gap-1">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="text-body-sm font-medium">{group.title}</h3>
              {group.goals.length > 0 && (
                <span className="text-meta text-muted-foreground tabular-nums">
                  {done} of {group.goals.length} done
                </span>
              )}
            </div>
            {group.goals.length === 0 ? (
              <p className="text-body-sm text-muted-foreground">No sub-goals yet.</p>
            ) : (
              <ul className="divide-y">
                {group.goals.map((goal) => (
                  <SubGoalItem key={goal.id} goal={goal} {...actions} />
                ))}
              </ul>
            )}
          </section>
        );
      })}
    </div>
  );
}
