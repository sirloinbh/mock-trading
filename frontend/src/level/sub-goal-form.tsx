// Managed file. Edit it in sirloinbh/project-standards templates/query/frontend/src/level/
// Renames or moves one sub-goal of the current level, opened from its row (project-standards #1792, #1918).
import { type FormEvent, useEffect, useState } from 'react';

import { BusyButton } from '../components/busy-button/busy-button';
import { Button } from '../components/ui/button';
import { DateField } from '../components/ui/date-field';
import { FieldError } from '../components/ui/field';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Notice } from '../components/ui/notice';
import { apiKey, useApiMutation } from '../lib/query';
import { useNotice } from '../lib/use-notice';
import { LEVEL_PATH, type LevelSubGoal } from './level-model';
import { dateError, deadlineError, textError, useFieldErrors } from './use-field-errors';

export function SubGoalForm({ goal, onSaved, onCancel }: { goal: LevelSubGoal; onSaved: () => void; onCancel: () => void }) {
  const [title, setTitle] = useState(goal.title);
  const [startDate, setStartDate] = useState(goal.startDate);
  const [deadline, setDeadline] = useState(goal.deadline);
  const fields = useFieldErrors();
  const { notice, error, clear } = useNotice();
  // The form opens below the list, away from the button that opened it.
  useEffect(() => document.getElementById('edit-goal-title')?.focus(), []);
  // The whole sub-goal goes back, so its done mark, plan and measured values stay.
  const save = useApiMutation(() => ({ path: `${LEVEL_PATH}/sub-goals/${goal.id}`, method: 'PUT', body: { ...goal, title, startDate, deadline } }), {
    invalidate: [apiKey(LEVEL_PATH)],
    onSuccess: onSaved,
    onError: error,
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    clear();
    if (
      fields.check([
        ['edit-goal-title', textError(title, 'Enter a title.')],
        ['edit-goal-start', dateError(startDate)],
        ['edit-goal-deadline', deadlineError(deadline, startDate)],
      ])
    )
      save.mutate();
  };
  return (
    <form aria-label={`Change ${goal.title}`} onSubmit={submit} noValidate className="grid gap-3 sm:grid-cols-2">
      <div className="flex flex-col gap-2 sm:col-span-2">
        <Label htmlFor="edit-goal-title">Title</Label>
        <Input id="edit-goal-title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} {...fields.props('edit-goal-title')} />
        <FieldError name="edit-goal-title">{fields.of('edit-goal-title')}</FieldError>
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="edit-goal-start">Start date</Label>
        <DateField id="edit-goal-start" label="Start date" value={startDate} onValueChange={setStartDate} {...fields.props('edit-goal-start')} />
        <FieldError name="edit-goal-start">{fields.of('edit-goal-start')}</FieldError>
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="edit-goal-deadline">New deadline</Label>
        <DateField id="edit-goal-deadline" label="New deadline" value={deadline} onValueChange={setDeadline} {...fields.props('edit-goal-deadline')} />
        <FieldError name="edit-goal-deadline">{fields.of('edit-goal-deadline')}</FieldError>
      </div>
      <div className="flex flex-wrap gap-2 sm:col-span-2">
        <BusyButton type="submit" busy={save.isPending}>
          Save sub-goal
        </BusyButton>
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
      </div>
      <div className="sm:col-span-2">
        <Notice notice={notice} />
      </div>
    </form>
  );
}
