// Managed file. Edit it in sirloinbh/project-standards templates/query/frontend/src/level/
// Renames, moves or deletes one sub-goal of the current level (project-standards #1792). SubGoalList of the kit has no row
// actions, so the sub-goal is chosen here.
import { type FormEvent, useRef, useState } from 'react';

import { BusyButton } from '../components/busy-button/busy-button';
import { ConfirmDialog } from '../components/ui/confirm-dialog';
import { DateField } from '../components/ui/date-field';
import { FieldError } from '../components/ui/field';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { NativeSelect } from '../components/ui/native-select';
import { Notice } from '../components/ui/notice';
import { apiKey, useApiMutation } from '../lib/query';
import { useNotice } from '../lib/use-notice';
import { LEVEL_PATH, type LevelSubGoal } from './level-model';
import { dateError, deadlineError, textError, useFieldErrors } from './use-field-errors';

const invalidate = [apiKey(LEVEL_PATH)];

function EditForm({ goal, onSaved, onDeleted, onError }: { goal: LevelSubGoal; onSaved: () => void; onDeleted: () => void; onError: (cause: unknown) => void }) {
  const [title, setTitle] = useState(goal.title);
  const [startDate, setStartDate] = useState(goal.startDate);
  const [deadline, setDeadline] = useState(goal.deadline);
  const [confirming, setConfirming] = useState(false);
  const fields = useFieldErrors();
  const deleteRef = useRef<HTMLButtonElement>(null);
  const path = `${LEVEL_PATH}/sub-goals/${goal.id}`;
  // The whole sub-goal goes back, so its done mark, plan and measured values stay.
  const save = useApiMutation(() => ({ path, method: 'PUT', body: { ...goal, title, startDate, deadline } }), { invalidate, onSuccess: onSaved, onError });
  const remove = useApiMutation(() => ({ path, method: 'DELETE' }), { invalidate, onSuccess: onDeleted, onError });
  const submit = (event: FormEvent) => {
    event.preventDefault();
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
        <BusyButton type="submit" busy={save.isPending || remove.isPending}>
          Save sub-goal
        </BusyButton>
        <BusyButton ref={deleteRef} variant="outline" onClick={() => setConfirming(true)} busy={save.isPending || remove.isPending}>
          Delete sub-goal
        </BusyButton>
      </div>
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        returnFocusRef={deleteRef}
        title="Delete this sub-goal?"
        description={`${goal.title} is removed from the level. This cannot be undone.`}
        onConfirm={() => remove.mutate()}
      />
    </form>
  );
}

export function SubGoalEditor({ goals }: { goals: LevelSubGoal[] }) {
  const [id, setId] = useState('');
  const select = useRef<HTMLSelectElement>(null);
  const { notice, status, error, clear } = useNotice();
  const goal = goals.find((g) => String(g.id) === id);
  const done = (text: string) => {
    setId('');
    status(text);
    select.current?.focus();
  };
  if (!goals.length && !notice) return null;
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-2">
        <Label htmlFor="edit-goal">Change a sub-goal</Label>
        <NativeSelect
          id="edit-goal"
          ref={select}
          value={goal ? id : ''}
          onChange={(e) => {
            setId(e.target.value);
            clear();
          }}
        >
          <option value="">Choose a sub-goal</option>
          {goals.map((g) => (
            <option key={g.id} value={g.id}>
              {g.title}
            </option>
          ))}
        </NativeSelect>
      </div>
      {goal && <EditForm key={goal.id} goal={goal} onSaved={() => done('Sub-goal saved.')} onDeleted={() => done('Sub-goal deleted.')} onError={error} />}
      <Notice notice={notice} />
    </div>
  );
}
