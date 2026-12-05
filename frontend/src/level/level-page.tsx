// Managed file. Edit it in sirloinbh/project-standards templates/query/frontend/src/level/
// The Level menu at /level (project-standards ADR-0032 section 9, #1268). The app gives the goal's name and renders it
// on its /level route; everything else comes from GET /api/level (backend/src/standard/level.ts).
//
//   <Route path="/level" element={<LevelPage goal="Strength and running" />} />
import { levelBlocks } from '@sirloinbh/goal-levels';
import { type FormEvent, useState } from 'react';

import { LevelCard } from '../components/goal-level/level-card';
import { levelName } from '../components/goal-level/level-format';
import { LevelLadder } from '../components/goal-level/level-ladder';
import { LevelResultEntry } from '../components/goal-level/level-result-entry';
import { LevelStatusBadge } from '../components/goal-level/level-status';
import { RevisionHistory } from '../components/goal-level/revision-history';
import { SubGoalList } from '../components/goal-level/sub-goal-list';
import { LoadFailed, LoadingRegion } from '../components/load-state/load-state';
import { Button } from '../components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Checkbox } from '../components/ui/checkbox';
import { DateField } from '../components/ui/date-field';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { NativeSelect } from '../components/ui/native-select';
import { Notice } from '../components/ui/notice';
import { PageHeader } from '../components/ui/page-header';
import { SegmentedControl } from '../components/ui/segmented-control';
import { APPS, CURRENT_APP } from '../lib/apps';
import { formatDate } from '../lib/format';
import { apiKey, useApiMutation, useApiQuery } from '../lib/query';
import { actualText, ladderRows, LEVEL_PATH, type LevelMetric, LEVELS, type LevelView, linkHref, previewStatus, targetText } from './level-model';
import { LevelSetup } from './level-setup';

const invalidate = [apiKey(LEVEL_PATH)];

function ErrorText({ error }: { error: string | null }) {
  return <Notice notice={error ? { kind: 'error', text: error } : undefined} />;
}

/** Milestone items due up to the current level, checked when done. */
function MilestoneItems({ view, metric }: { view: LevelView; metric: LevelMetric }) {
  const [error, setError] = useState<string | null>(null);
  const add = useApiMutation<unknown, string>((itemKey) => ({ path: `${LEVEL_PATH}/results`, body: { metricId: metric.id, level: view.currentLevel, value: 1, measuredOn: view.today, itemKey } }), {
    invalidate,
    onError: (e) => setError(e.message),
  });
  const remove = useApiMutation<unknown, number>((id) => ({ path: `${LEVEL_PATH}/results/${id}`, method: 'DELETE' }), { invalidate, onError: (e) => setError(e.message) });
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
              <Checkbox id={id} checked={Boolean(done)} disabled={add.isPending || remove.isPending} onCheckedChange={(checked) => (checked === true ? add.mutate(item.key) : done && remove.mutate(done.id))} />
              <Label htmlFor={id} className="cursor-pointer">
                {levelName(item.level)} · {item.title}
              </Label>
            </li>
          );
        })}
      </ul>
      <ErrorText error={error} />
    </div>
  );
}

function TargetChange({ view, metric }: { view: LevelView; metric: LevelMetric }) {
  const [level, setLevel] = useState(String(Math.min(Math.max(view.currentLevel + 1, 1), 11)));
  const [target, setTarget] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const change = useApiMutation<LevelView>(() => ({ path: `${LEVEL_PATH}/targets`, body: { metricId: metric.id, level: Number(level), target: Number(target), reason } }), {
    invalidate,
    onSuccess: () => {
      setTarget('');
      setReason('');
      setError(null);
    },
    onError: (e) => setError(e.message),
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (target.trim() === '' || !Number.isFinite(Number(target))) return setError('Enter a number.');
    if (!reason.trim()) return setError('Enter a reason.');
    change.mutate();
  };
  return (
    <form aria-label={`Change a target of ${metric.label}`} onSubmit={submit} noValidate className="grid gap-3 sm:grid-cols-[8rem_1fr_2fr_auto] sm:items-end">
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
        <Label htmlFor={`change-target-${metric.id}`}>New target{metric.unit ? ` (${metric.unit})` : ''}</Label>
        <Input id={`change-target-${metric.id}`} inputMode="decimal" value={target} onChange={(e) => setTarget(e.target.value)} />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor={`change-reason-${metric.id}`}>Reason</Label>
        <Input id={`change-reason-${metric.id}`} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} />
      </div>
      <Button type="submit" disabled={change.isPending}>
        Change target
      </Button>
      <div className="sm:col-span-4">
        <ErrorText error={error} />
      </div>
    </form>
  );
}

function PlanChanges({ view, metric }: { view: LevelView; metric: LevelMetric | undefined }) {
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const replan = useApiMutation<LevelView>(() => ({ path: `${LEVEL_PATH}/replan`, body: { metricId: metric?.id, reason } }), {
    invalidate,
    onSuccess: () => {
      setReason('');
      setError(null);
    },
    onError: (e) => setError(e.message),
  });
  const canReplan = metric?.kind === 'curve' && metric.curve !== 'table';
  const label = (id: number | null) => view.metrics.find((m) => m.id === id)?.label;
  return (
    <div className="flex flex-col gap-3">
      {canReplan && (
        <div className="flex flex-col gap-2">
          <Label htmlFor="replan-reason">Reason for a re-plan of {metric.label}</Label>
          <Input id="replan-reason" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} />
        </div>
      )}
      <RevisionHistory
        revisions={view.revisions.map((r) => ({ ...r, field: label(r.metricId) ? `${label(r.metricId)} · ${r.field}` : r.field }))}
        onReplan={
          canReplan
            ? () => {
                if (!reason.trim()) return setError('Enter a reason for the re-plan.');
                replan.mutate();
              }
            : undefined
        }
        replanLabel={metric ? `Re-plan ${metric.label} from the latest result` : undefined}
        busy={replan.isPending}
      />
      <ErrorText error={error} />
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
  const [error, setError] = useState<string | null>(null);
  const add = useApiMutation(() => ({ path: `${LEVEL_PATH}/sub-goals`, body: { level: view.currentLevel, block: block ? Number(block) : null, title, startDate, deadline } }), {
    invalidate,
    onSuccess: () => {
      setTitle('');
      setError(null);
    },
    onError: (e) => setError(e.message),
  });
  const toggle = useApiMutation<unknown, { id: number; done: boolean }>(
    ({ id, done }) => {
      const g = view.subGoals.find((s) => s.id === id);
      return { path: `${LEVEL_PATH}/sub-goals/${id}`, method: 'PUT', body: { ...g, done } };
    },
    { invalidate, onError: (e) => setError(e.message) },
  );
  const mine = view.subGoals.filter((g) => g.level === view.currentLevel);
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
    if (!title.trim()) return setError('Enter a title.');
    add.mutate();
  };
  return (
    <div className="flex flex-col gap-4">
      <SubGoalList groups={groups} onToggle={(id, done) => toggle.mutate({ id: Number(id), done })} />
      <form aria-label="Add a sub-goal" onSubmit={submit} noValidate className="grid gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-2 sm:col-span-2">
          <Label htmlFor="sub-goal-title">Sub-goal</Label>
          <Input id="sub-goal-title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} />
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
          <DateField id="sub-goal-start" label="Starts on" value={startDate} onValueChange={setStartDate} />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="sub-goal-deadline">Deadline</Label>
          <DateField id="sub-goal-deadline" label="Deadline" value={deadline} onValueChange={setDeadline} />
        </div>
        <div className="flex items-end">
          <Button type="submit" disabled={add.isPending}>
            Add sub-goal
          </Button>
        </div>
        <div className="sm:col-span-2">
          <ErrorText error={error} />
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
  const [error, setError] = useState<string | null>(null);
  const add = useApiMutation(() => ({ path: `${LEVEL_PATH}/links`, body: { level: view.currentLevel, targetProject: project, targetLevel: Number(targetLevel), kind, label } }), {
    invalidate,
    onSuccess: () => {
      setLabel('');
      setError(null);
    },
    onError: (e) => setError(e.message),
  });
  const remove = useApiMutation<unknown, number>((id) => ({ path: `${LEVEL_PATH}/links/${id}`, method: 'DELETE' }), { invalidate, onError: (e) => setError(e.message) });
  const mine = view.links.filter((l) => l.level === view.currentLevel);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!label.trim()) return setError('Enter a label.');
    add.mutate();
  };
  return (
    <div className="flex flex-col gap-4">
      {mine.length > 0 && (
        <ul className="divide-y">
          {mine.map((l) => (
            <li key={l.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <span className="text-body-sm">
                {l.label} · {APPS.find((a) => a.name === l.targetProject)?.label ?? l.targetProject} {levelName(l.targetLevel)}
              </span>
              <Button variant="outline" onClick={() => remove.mutate(l.id)} disabled={remove.isPending}>
                Remove {l.label}
              </Button>
            </li>
          ))}
        </ul>
      )}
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
          <Input id="link-label" value={label} onChange={(e) => setLabel(e.target.value)} maxLength={80} />
        </div>
        <div>
          <Button type="submit" disabled={add.isPending}>
            Add link
          </Button>
        </div>
        <div className="sm:col-span-2">
          <ErrorText error={error} />
        </div>
      </form>
    </div>
  );
}

function Overview({ view, goal }: { view: LevelView; goal: string }) {
  const [metricKey, setMetricKey] = useState(view.metrics[0]?.key ?? '');
  const [error, setError] = useState<string | null>(null);
  const metric = view.metrics.find((m) => m.key === metricKey) ?? view.metrics[0];
  const current = view.ladder[view.currentLevel];
  const row = current?.metrics.find((m) => m.metricId === metric?.id);
  const record = useApiMutation<unknown, { value: number; date: string }>((r) => ({ path: `${LEVEL_PATH}/results`, body: { metricId: metric?.id, level: view.currentLevel, value: r.value, measuredOn: r.date } }), {
    invalidate,
    onSuccess: () => setError(null),
    onError: (e) => setError(e.message),
  });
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
            <LevelResultEntry
              metric={metric.label}
              level={view.currentLevel}
              unit={metric.unit || 'value'}
              step={metric.roundingUnit ?? 1}
              previewStatus={(value) => previewStatus(view, metric, view.currentLevel, value)}
              busy={record.isPending}
              today={view.today}
              onSubmit={(r) => record.mutate(r)}
            />
          )}
          <ErrorText error={error} />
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
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Level" description={`${goal}: Lv0 is the measured start, Lv11 the final goal, one calendar year per level.`} />
      {query.isPending ? (
        <LoadingRegion label="Loading the levels" />
      ) : query.isError ? (
        <LoadFailed message={query.error.message} onRetry={() => void query.refetch()} pending={query.isFetching} />
      ) : query.data.fixed ? (
        <Overview view={query.data} goal={goal} />
      ) : (
        <LevelSetup view={query.data} />
      )}
    </div>
  );
}
