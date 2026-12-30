// Managed file. Edit it in sirloinbh/project-standards templates/query/frontend/src/level/
// The Level menu at /level (project-standards ADR-0032 section 9, #1268). The app gives the goal's name and renders it
// on its /level route; everything else comes from GET /api/level (backend/src/standard/level.ts).
//
//   <Route path="/level" element={<LevelPage goal="Strength and running" />} />
import { levelBlocks } from '@sirloinbh/goal-levels';
import { type FormEvent, Fragment, useEffect, useRef, useState } from 'react';

import { BusyButton } from '../components/busy-button/busy-button';
import { LevelCard } from '../components/goal-level/level-card';
import { levelName } from '../components/goal-level/level-format';
import { LevelLadder } from '../components/goal-level/level-ladder';
import { LevelStatusBadge } from '../components/goal-level/level-status';
import { RevisionHistory } from '../components/goal-level/revision-history';
import { SubGoalList } from '../components/goal-level/sub-goal-list';
import { LoadFailed, LoadingRegion } from '../components/load-state/load-state';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Checkbox } from '../components/ui/checkbox';
import { ConfirmDialog } from '../components/ui/confirm-dialog';
import { DateField } from '../components/ui/date-field';
import { FieldError } from '../components/ui/field';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { NativeSelect } from '../components/ui/native-select';
import { Notice } from '../components/ui/notice';
import { PageHeader } from '../components/ui/page-header';
import { SegmentedControl } from '../components/ui/segmented-control';
import { APPS, CURRENT_APP } from '../lib/apps';
import { formatDate } from '../lib/format';
import { apiKey, useApiMutation, useApiQuery } from '../lib/query';
import { useNotice } from '../lib/use-notice';
import { actualText, ladderRows, LEVEL_PATH, type LevelMetric, LEVELS, type LevelSubGoal, type LevelView, linkHref, targetText } from './level-model';
import { RecordedResults, RecordResult } from './level-results';
import { LevelSetup } from './level-setup';
import { SubGoalForm } from './sub-goal-form';
import { dateError, deadlineError, numberError, textError, useFieldErrors } from './use-field-errors';
import { useFocusAfterRemoval } from './use-focus-after-removal';

const invalidate = [apiKey(LEVEL_PATH)];

/** Milestone items due up to the current level, checked when done. */
function MilestoneItems({ view, metric }: { view: LevelView; metric: LevelMetric }) {
  const { notice, error, clear } = useNotice();
  const add = useApiMutation<unknown, string>((itemKey) => ({ path: `${LEVEL_PATH}/results`, body: { metricId: metric.id, level: view.currentLevel, value: 1, measuredOn: view.today, itemKey } }), {
    invalidate,
    onSuccess: clear,
    onError: error,
  });
  const remove = useApiMutation<unknown, number>((id) => ({ path: `${LEVEL_PATH}/results/${id}`, method: 'DELETE' }), { invalidate, onSuccess: clear, onError: error });
  const items = view.plan.filter((p) => p.metricId === metric.id && p.level <= Math.max(view.currentLevel, 1)).flatMap((p) => p.items);
  if (!items.length) return <p className="text-body-sm text-muted-foreground">No items are due yet.</p>;
  return (
    <div className="flex flex-col gap-2">
      <ul className="divide-y">
        {items.map((item) => {
          const done = view.results.find((r) => r.metricId === metric.id && r.itemKey === item.key);
          const id = `item-${metric.id}-${item.key}`;
          return (
            <li key={item.key} className="flex min-h-10 items-center gap-3 py-2">
              {/* A change during a save is ignored. A disabled checkbox would lose the keyboard focus (#1796). */}
              <Checkbox
                id={id}
                checked={Boolean(done)}
                onCheckedChange={(checked) => {
                  if (add.isPending || remove.isPending) return;
                  if (checked === true) add.mutate(item.key);
                  else if (done) remove.mutate(done.id);
                }}
              />
              <Label htmlFor={id} className="cursor-pointer">
                {levelName(item.level)} · {item.title}
              </Label>
            </li>
          );
        })}
      </ul>
      <Notice notice={notice} />
    </div>
  );
}

function TargetChange({ view, metric }: { view: LevelView; metric: LevelMetric }) {
  const [level, setLevel] = useState(String(Math.min(Math.max(view.currentLevel + 1, 1), 11)));
  const [target, setTarget] = useState('');
  const [reason, setReason] = useState('');
  const { notice, status, error, clear } = useNotice();
  const fields = useFieldErrors();
  const [targetId, reasonId] = [`change-target-${metric.id}`, `change-reason-${metric.id}`];
  const change = useApiMutation<LevelView>(() => ({ path: `${LEVEL_PATH}/targets`, body: { metricId: metric.id, level: Number(level), target: Number(target), reason } }), {
    invalidate,
    onSuccess: () => {
      setTarget('');
      setReason('');
      status('Target changed.');
    },
    onError: error,
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    clear();
    if (
      fields.check([
        [targetId, numberError(target)],
        [reasonId, textError(reason, 'Enter a reason.')],
      ])
    )
      change.mutate();
  };
  return (
    <form aria-label={`Change a target of ${metric.label}`} onSubmit={submit} noValidate className="grid gap-3 sm:grid-cols-[8rem_1fr_2fr] sm:items-start">
      <div className="flex flex-col gap-2">
        <Label htmlFor={`change-level-${metric.id}`}>Level</Label>
        <NativeSelect id={`change-level-${metric.id}`} value={level} onChange={(e) => setLevel(e.target.value)}>
          {LEVELS.slice(1).map((n) => (
            <option key={n} value={n}>
              {levelName(n)}
            </option>
          ))}
        </NativeSelect>
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor={targetId}>New target{metric.unit ? ` (${metric.unit})` : ''}</Label>
        <Input id={targetId} inputMode="decimal" value={target} onChange={(e) => setTarget(e.target.value)} {...fields.props(targetId)} />
        <FieldError name={targetId}>{fields.of(targetId)}</FieldError>
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor={reasonId}>Reason</Label>
        <Input id={reasonId} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} {...fields.props(reasonId)} />
        <FieldError name={reasonId}>{fields.of(reasonId)}</FieldError>
      </div>
      <div className="flex flex-col items-start gap-2 sm:col-span-3">
        <BusyButton type="submit" busy={change.isPending}>
          Change target
        </BusyButton>
        <Notice notice={notice} />
      </div>
    </form>
  );
}

function PlanChanges({ view, metric }: { view: LevelView; metric: LevelMetric | undefined }) {
  const [reason, setReason] = useState('');
  const { notice, status, error, clear } = useNotice();
  const fields = useFieldErrors();
  const replan = useApiMutation<LevelView>(() => ({ path: `${LEVEL_PATH}/replan`, body: { metricId: metric?.id, reason } }), {
    invalidate,
    onSuccess: () => {
      setReason('');
      status('Plan updated.');
    },
    onError: error,
  });
  const canReplan = metric?.kind === 'curve' && metric.curve !== 'table';
  const label = (id: number | null) => view.metrics.find((m) => m.id === id)?.label;
  return (
    <div className="flex flex-col gap-3">
      {canReplan && (
        <form
          aria-label={`Re-plan ${metric.label}`}
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            clear();
            if (fields.check([['replan-reason', textError(reason, 'Enter a reason for the re-plan.')]])) replan.mutate();
          }}
          className="flex flex-col items-start gap-2"
        >
          <Label htmlFor="replan-reason">Reason for a re-plan of {metric.label}</Label>
          <Input id="replan-reason" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} {...fields.props('replan-reason')} />
          <FieldError name="replan-reason">{fields.of('replan-reason')}</FieldError>
          <BusyButton type="submit" variant="outline" busy={replan.isPending}>
            Re-plan {metric.label} from the latest result
          </BusyButton>
          <Notice notice={notice} />
        </form>
      )}
      <RevisionHistory
        revisions={view.revisions.map((r) => ({ ...r, field: label(r.metricId) ? `${label(r.metricId)} · ${r.field}` : r.field }))}
      />
    </div>
  );
}

function SubGoals({ view }: { view: LevelView }) {
  const level = view.ladder[view.currentLevel];
  const blocks = level && level.level > 0 ? levelBlocks({ start: level.start, end: level.end }) : [];
  const [title, setTitle] = useState('');
  const [block, setBlock] = useState('');
  const [startDate, setStartDate] = useState(view.today);
  const [deadline, setDeadline] = useState(level?.end ?? view.today);
  const { notice, status, error, clear } = useNotice();
  const fields = useFieldErrors();
  const add = useApiMutation(() => ({ path: `${LEVEL_PATH}/sub-goals`, body: { level: view.currentLevel, block: block ? Number(block) : null, title, startDate, deadline } }), {
    invalidate,
    onSuccess: () => {
      setTitle('');
      status('Sub-goal added.');
    },
    onError: error,
  });
  // Its own message, beside the list and not under the form for a new sub-goal.
  const listed = useNotice();
  const toggle = useApiMutation<unknown, { id: number; done: boolean }>(
    ({ id, done }) => {
      const g = view.subGoals.find((s) => s.id === id);
      return { path: `${LEVEL_PATH}/sub-goals/${id}`, method: 'PUT', body: { ...g, done } };
    },
    { invalidate, onSuccess: listed.clear, onError: listed.error },
  );
  const mine = view.subGoals.filter((g) => g.level === view.currentLevel);
  const [editingId, setEditingId] = useState<number | null>(null);
  const editing = mine.find((g) => g.id === editingId);
  const [deleting, setDeleting] = useState<LevelSubGoal | null>(null);
  const list = useRef<HTMLDivElement>(null);
  // Focus goes back to the button of the row, and to the list after a delete, which removes the row.
  const returnFocus = useRef<HTMLElement | null>(null);
  const openRow = (id: string | number) => {
    listed.clear();
    returnFocus.current = document.activeElement instanceof HTMLElement && document.activeElement !== document.body ? document.activeElement : list.current;
    return mine.find((g) => g.id === id);
  };
  const closeEdit = () => {
    setEditingId(null);
    returnFocus.current?.focus();
  };
  const remove = useApiMutation<unknown, number>((id) => ({ path: `${LEVEL_PATH}/sub-goals/${id}`, method: 'DELETE' }), {
    invalidate,
    onSuccess: () => listed.status('Sub-goal deleted.'),
    onError: listed.error,
  });
  const groups = [
    { key: 'level', title: `${levelName(view.currentLevel)} as a whole`, block: null as number | null },
    ...blocks.filter((b) => b.kind === 'plan').map((b) => ({ key: `plan-${b.index}`, title: `Plan ${b.index} · ${formatDate(b.start)} to ${formatDate(b.end)}`, block: b.index })),
  ].map((g) => ({
    key: g.key,
    title: g.title,
    goals: mine
      .filter((s) => s.block === g.block)
      .map((s) => ({
        id: s.id,
        title: s.title,
        done: s.done,
        target: s.target === null ? undefined : String(s.target),
        actual: s.actual === null ? null : String(s.actual),
        status: s.status,
      })),
  }));
  const submit = (event: FormEvent) => {
    event.preventDefault();
    clear();
    if (
      fields.check([
        ['sub-goal-title', textError(title, 'Enter a title.')],
        ['sub-goal-start', dateError(startDate)],
        ['sub-goal-deadline', deadlineError(deadline, startDate)],
      ])
    )
      add.mutate();
  };
  return (
    <div className="flex flex-col gap-4">
      <div ref={list} role="group" aria-label="Sub-goals" tabIndex={-1} className="outline-none">
        <SubGoalList
          groups={groups}
          onToggle={(id, done) => toggle.mutate({ id: Number(id), done })}
          onEdit={(id) => setEditingId(openRow(id)?.id ?? null)}
          onDelete={(id) => setDeleting(openRow(id) ?? null)}
        />
      </div>
      {editing && (
        <SubGoalForm
          key={editing.id}
          goal={editing}
          onSaved={() => {
            closeEdit();
            listed.status('Sub-goal saved.');
          }}
          onCancel={closeEdit}
        />
      )}
      <Notice notice={listed.notice} />
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        returnFocusRef={returnFocus}
        title="Delete this sub-goal?"
        description={deleting ? `${deleting.title} is removed from the level. This cannot be undone.` : undefined}
        onConfirm={() => {
          if (!deleting || remove.isPending) return;
          returnFocus.current = list.current;
          remove.mutate(deleting.id);
        }}
      />
      <form aria-label="Add a sub-goal" onSubmit={submit} noValidate className="grid gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-2 sm:col-span-2">
          <Label htmlFor="sub-goal-title">Sub-goal</Label>
          <Input id="sub-goal-title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} {...fields.props('sub-goal-title')} />
          <FieldError name="sub-goal-title">{fields.of('sub-goal-title')}</FieldError>
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="sub-goal-block">Part of</Label>
          <NativeSelect id="sub-goal-block" value={block} onChange={(e) => setBlock(e.target.value)}>
            <option value="">The whole level</option>
            {blocks
              .filter((b) => b.kind === 'plan')
              .map((b) => (
                <option key={b.index} value={b.index}>
                  Plan {b.index}
                </option>
              ))}
          </NativeSelect>
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="sub-goal-start">Starts on</Label>
          <DateField id="sub-goal-start" label="Starts on" value={startDate} onValueChange={setStartDate} {...fields.props('sub-goal-start')} />
          <FieldError name="sub-goal-start">{fields.of('sub-goal-start')}</FieldError>
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="sub-goal-deadline">Deadline</Label>
          <DateField id="sub-goal-deadline" label="Deadline" value={deadline} onValueChange={setDeadline} {...fields.props('sub-goal-deadline')} />
          <FieldError name="sub-goal-deadline">{fields.of('sub-goal-deadline')}</FieldError>
        </div>
        <div className="flex items-end">
          <BusyButton type="submit" busy={add.isPending}>
            Add sub-goal
          </BusyButton>
        </div>
        <div className="sm:col-span-2">
          <Notice notice={notice} />
        </div>
      </form>
    </div>
  );
}

function Links({ view }: { view: LevelView }) {
  const [project, setProject] = useState(CURRENT_APP);
  const [targetLevel, setTargetLevel] = useState(String(view.currentLevel));
  const [kind, setKind] = useState<'prerequisite' | 'related'>('related');
  const [label, setLabel] = useState('');
  const { notice, status, error, clear } = useNotice();
  const fields = useFieldErrors();
  const add = useApiMutation(() => ({ path: `${LEVEL_PATH}/links`, body: { level: view.currentLevel, targetProject: project, targetLevel: Number(targetLevel), kind, label } }), {
    invalidate,
    onSuccess: () => {
      setLabel('');
      status('Link added.');
    },
    onError: error,
  });
  // Its own message, beside the links and not under the form for a new one.
  const removed = useNotice();
  const remove = useApiMutation<unknown, number>((id) => ({ path: `${LEVEL_PATH}/links/${id}`, method: 'DELETE' }), {
    invalidate,
    onSuccess: () => removed.status('Link removed.'),
    onError: removed.error,
  });
  const mine = view.links.filter((l) => l.level === view.currentLevel);
  const focusAfter = useFocusAfterRemoval(mine.map((l) => l.id));
  const submit = (event: FormEvent) => {
    event.preventDefault();
    clear();
    if (fields.check([['link-label', textError(label, 'Enter a label.')]])) add.mutate();
  };
  return (
    <div className="flex flex-col gap-4">
      {mine.length > 0 && (
        <ul className="divide-y">
          {mine.map((l, i) => (
            <li key={l.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <span className="text-body-sm">
                {l.label} · {APPS.find((a) => a.name === l.targetProject)?.label ?? l.targetProject} {levelName(l.targetLevel)}
              </span>
              <BusyButton
                id={`link-remove-${l.id}`}
                variant="outline"
                busy={remove.isPending}
                onClick={() => {
                  const next = mine[i + 1] ?? mine[i - 1];
                  focusAfter(l.id, next ? `link-remove-${next.id}` : 'link-add');
                  remove.mutate(l.id);
                }}
              >
                Remove {l.label}
              </BusyButton>
            </li>
          ))}
        </ul>
      )}
      <Notice notice={removed.notice} />
      <form aria-label="Link a goal" onSubmit={submit} noValidate className="grid gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label htmlFor="link-app">App</Label>
          <NativeSelect id="link-app" value={project} onChange={(e) => setProject(e.target.value)}>
            {(APPS.length ? APPS : [{ name: CURRENT_APP, label: 'This app' }]).map((a) => (
              <option key={a.name} value={a.name}>
                {a.label}
              </option>
            ))}
          </NativeSelect>
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="link-level">Level there</Label>
          <NativeSelect id="link-level" value={targetLevel} onChange={(e) => setTargetLevel(e.target.value)}>
            {LEVELS.map((n) => (
              <option key={n} value={n}>
                {levelName(n)}
              </option>
            ))}
          </NativeSelect>
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="link-kind">Kind</Label>
          <NativeSelect id="link-kind" value={kind} onChange={(e) => setKind(e.target.value as 'prerequisite' | 'related')}>
            <option value="related">Related</option>
            <option value="prerequisite">Needed first</option>
          </NativeSelect>
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="link-label">Label</Label>
          <Input id="link-label" value={label} onChange={(e) => setLabel(e.target.value)} maxLength={80} {...fields.props('link-label')} />
          <FieldError name="link-label">{fields.of('link-label')}</FieldError>
        </div>
        <div>
          <BusyButton id="link-add" type="submit" busy={add.isPending}>
            Add link
          </BusyButton>
        </div>
        <div className="sm:col-span-2">
          <Notice notice={notice} />
        </div>
      </form>
    </div>
  );
}

/**
 * A link from another app ends in `#lv<n>` (linkHref). The browser looks for that item before the levels are loaded, so the page
 * goes there itself once the ladder is on the screen (#1798). Only on arrival: a later refresh does not move the page.
 */
function useLinkedLevel() {
  useEffect(() => {
    const id = /^#(lv\d+)$/.exec(window.location.hash)?.[1];
    const item = id ? document.getElementById(id) : null;
    if (!item) return;
    item.tabIndex = -1;
    item.scrollIntoView();
    item.focus({ preventScroll: true });
  }, []);
}

function Overview({ view, goal }: { view: LevelView; goal: string }) {
  useLinkedLevel();
  const [metricKey, setMetricKey] = useState(view.metrics[0]?.key ?? '');
  const metric = view.metrics.find((m) => m.key === metricKey) ?? view.metrics[0];
  const current = view.ladder[view.currentLevel];
  const row = current?.metrics.find((m) => m.metricId === metric?.id);
  if (!metric || !current) return null;
  return (
    <div className="flex flex-col gap-6">
      {view.metrics.length > 1 && (
        <SegmentedControl label="Metric" options={view.metrics.map((m) => ({ value: m.key, label: m.label }))} value={metric.key} onValueChange={setMetricKey} />
      )}
      <div className="flex flex-wrap items-center gap-2 text-body-sm">
        {levelName(view.currentLevel)} overall: <LevelStatusBadge status={current.status} late={current.late} />
        <span className="text-muted-foreground">Plan version {view.version}</span>
      </div>
      <LevelCard
        goal={`${goal} · ${metric.label}`}
        level={view.currentLevel}
        start={current.start}
        end={current.end}
        target={targetText(metric, row)}
        actual={actualText(metric, row)}
        rate={row?.rate}
        status={row?.status}
        late={current.late}
        today={view.today}
        links={view.links.filter((l) => l.level === view.currentLevel).map((l) => ({ label: l.label, href: linkHref(l), kind: l.kind }))}
      />
      <Card>
        <CardHeader>
          <CardTitle>Record a result</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {metric.kind === 'milestone' ? (
            <MilestoneItems view={view} metric={metric} />
          ) : (
            // One key for both: two siblings with the same key would leave the first one behind when the metric changes.
            <Fragment key={metric.id}>
              <RecordResult view={view} metric={metric} />
              <RecordedResults view={view} metric={metric} />
            </Fragment>
          )}
        </CardContent>
      </Card>
      <section aria-labelledby="ladder-title" className="flex flex-col gap-3">
        <h2 id="ladder-title" className="text-title">
          Lv0 to Lv11: {metric.label}
        </h2>
        <LevelLadder label={`${goal}: ${metric.label}`} rows={ladderRows(view, metric)} currentLevel={view.currentLevel} />
      </section>
      <Card>
        <CardHeader>
          <CardTitle>Plan</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-6">
          {metric.kind === 'curve' && <TargetChange view={view} metric={metric} />}
          <PlanChanges view={view} metric={metric} />
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Sub-goals of {levelName(view.currentLevel)}</CardTitle>
        </CardHeader>
        <CardContent>
          <SubGoals view={view} />
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Linked goals of {levelName(view.currentLevel)}</CardTitle>
        </CardHeader>
        <CardContent>
          <Links view={view} />
        </CardContent>
      </Card>
    </div>
  );
}

/** The Level menu page. `goal` names the app's long-term goal, for example "Strength and running". */
export function LevelPage({ goal }: { goal: string }) {
  const query = useApiQuery<LevelView>(apiKey(LEVEL_PATH), LEVEL_PATH);
  // The text here is English in every app, also in one whose page language is Korean (#1804).
  return (
    <div lang="en" className="flex flex-col gap-6">
      <PageHeader title="Level" description={`${goal}: Lv0 is the measured start, Lv11 the final goal, one calendar year per level.`} />
      {/* A failed refresh keeps the page under the message: the setup form holds what is typed (#1791). */}
      {query.isError && (
        <LoadFailed
          message={query.data ? `The levels could not be refreshed, so this may be out of date. ${query.error.message}` : query.error.message}
          onRetry={() => void query.refetch()}
          pending={query.isFetching}
        />
      )}
      {query.data ? query.data.fixed ? <Overview view={query.data} goal={goal} /> : <LevelSetup view={query.data} /> : !query.isError && <LoadingRegion label="Loading the levels" />}
    </div>
  );
}
