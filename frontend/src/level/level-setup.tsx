// Managed file. Edit it in sirloinbh/project-standards templates/query/frontend/src/level/
// The Lv0 setup screen (ADR-0032 section 9, #1268): the owner enters each metric's baseline, final value, curve and
// unit, records the Lv0 measurements, sees the computed targets, and then fixes the plan as version 1.
import { useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';

import { LevelResultEntry } from '../components/goal-level/level-result-entry';
import { Button } from '../components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { ConfirmDialog } from '../components/ui/confirm-dialog';
import { DateField } from '../components/ui/date-field';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { NativeSelect } from '../components/ui/native-select';
import { Notice } from '../components/ui/notice';
import { Textarea } from '../components/ui/textarea';
import { apiKey, useApiMutation } from '../lib/query';
import { type CurveName, draftTargets, formatValue, latestResult, LEVEL_PATH, type LevelMetric, type LevelView, type MetricKind, plannedMetric } from './level-model';

/** One metric being edited: numbers stay text until they are saved. */
type Draft = {
  /** The saved metric being edited; null until a new one is saved. The key can change, the id cannot (#1786). */
  id: number | null;
  key: string;
  label: string;
  kind: MetricKind;
  direction: 'up' | 'down';
  unit: string;
  roundingUnit: string;
  curve: CurveName;
  baseline: string;
  final: string;
  table: string;
  bandMin: string;
  bandMax: string;
  items: string;
};

const blank: Draft = { id: null, key: '', label: '', kind: 'curve', direction: 'up', unit: '', roundingUnit: '1', curve: 'linear', baseline: '', final: '', table: '', bandMin: '', bandMax: '', items: '' };
const text = (v: number | null) => (v === null ? '' : String(v));
const number = (v: string) => (v.trim() === '' ? null : Number(v));

function draftOf(m: LevelMetric): Draft {
  return {
    id: m.id,
    key: m.key,
    label: m.label,
    kind: m.kind,
    direction: m.direction,
    unit: m.unit,
    roundingUnit: text(m.roundingUnit),
    curve: m.curve ?? 'linear',
    baseline: text(m.baseline),
    final: text(m.final),
    table: m.table?.join(', ') ?? '',
    bandMin: text(m.bandMin),
    bandMax: text(m.bandMax),
    items: m.items.map((it) => `${it.level} | ${it.key} | ${it.title}`).join('\n'),
  };
}

/** The request body of one metric. Items are one per line: "level | key | title". */
function metricBody(d: Draft) {
  return {
    id: d.id,
    key: d.key.trim(),
    label: d.label.trim(),
    kind: d.kind,
    direction: d.direction,
    unit: d.unit.trim(),
    roundingUnit: number(d.roundingUnit),
    curve: d.kind === 'curve' ? d.curve : null,
    baseline: number(d.baseline),
    final: number(d.final),
    table: d.kind === 'curve' && d.curve === 'table' && d.table.trim() ? d.table.split(',').map((v) => Number(v.trim())) : null,
    bandMin: number(d.bandMin),
    bandMax: number(d.bandMax),
    items: d.items
      .split('\n')
      .map((line) => line.split('|').map((part) => part.trim()))
      .filter((parts) => parts.length === 3 && parts.every(Boolean))
      .map(([lv, key, title]) => ({ level: Number(lv), key, title })),
  };
}

/** What fixing the plan makes final, one line per metric (#1787). */
function planLine(view: LevelView, metric: LevelMetric) {
  if (metric.kind === 'hold') return `${formatValue(metric.bandMin, '')} to ${formatValue(metric.bandMax, metric.unit)} at every level`;
  if (metric.kind === 'milestone') return metric.items.map((it) => `Lv${it.level} ${it.title}`).join(' · ');
  const targets = draftTargets(plannedMetric(view, metric));
  return targets ? targetsLine(targets, metric.unit) : 'no baseline or final value yet';
}

const targetsLine = (targets: number[], unit: string) => targets.map((t, n) => `Lv${n} ${formatValue(t, unit)}`).join(' · ');

/** The January 1 dates Lv1 can start on: the five years after Lv0 starts, and the chosen one. */
function lv1Starts(lv0Start: string, chosen: string) {
  const year = Number(lv0Start.slice(0, 4));
  const next = year ? Array.from({ length: 5 }, (_, n) => `${year + n + 1}-01-01`) : [];
  return [...new Set([...next, chosen])].sort();
}

function MetricFields({ draft, onChange, onRemove, index }: { draft: Draft; onChange: (d: Draft) => void; onRemove: () => void; index: number }) {
  const set = (patch: Partial<Draft>) => onChange({ ...draft, ...patch });
  const id = `metric-${index}`;
  const targets = draftTargets(metricBody(draft));
  const field = (name: Exclude<keyof Draft, 'id'>, label: string, props: { inputMode?: 'decimal'; placeholder?: string } = {}) => (
    <div className="flex flex-col gap-2">
      <Label htmlFor={`${id}-${name}`}>{label}</Label>
      <Input id={`${id}-${name}`} value={draft[name]} onChange={(e) => set({ [name]: e.target.value })} {...props} />
    </div>
  );
  return (
    <fieldset className="flex flex-col gap-3 rounded-lg border p-3">
      <legend className="px-1 text-body-sm font-medium">{draft.label || `Metric ${index + 1}`}</legend>
      <div className="grid gap-3 sm:grid-cols-2">
        {field('label', 'Name')}
        {field('key', 'Key (lowercase, for example lift_total)')}
        <div className="flex flex-col gap-2">
          <Label htmlFor={`${id}-kind`}>Kind</Label>
          <NativeSelect id={`${id}-kind`} value={draft.kind} onChange={(e) => set({ kind: e.target.value as MetricKind })}>
            <option value="curve">A number on a curve</option>
            <option value="hold">A number kept in a band</option>
            <option value="milestone">A list of items</option>
          </NativeSelect>
        </div>
        {field('unit', 'Unit (for example kg)')}
      </div>
      {draft.kind === 'curve' && (
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="flex flex-col gap-2">
            <Label htmlFor={`${id}-curve`}>Curve</Label>
            <NativeSelect id={`${id}-curve`} value={draft.curve} onChange={(e) => set({ curve: e.target.value as CurveName })}>
              {/* Short enough to fit the select at 360px (#1282); ADR-0032 section 3 has the full description. */}
              <option value="log">Log: fast early</option>
              <option value="linear">Linear: even steps</option>
              <option value="exponential">Exponential: fast late</option>
              <option value="geometric">Geometric: same % a year</option>
              <option value="table">Table: one per level</option>
            </NativeSelect>
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor={`${id}-direction`}>Direction</Label>
            <NativeSelect id={`${id}-direction`} value={draft.direction} onChange={(e) => set({ direction: e.target.value as 'up' | 'down' })}>
              <option value="up">Higher is better</option>
              <option value="down">Lower is better</option>
            </NativeSelect>
          </div>
          {draft.curve === 'table' ? (
            <div className="flex flex-col gap-2 sm:col-span-2">
              <Label htmlFor={`${id}-table`}>12 values, Lv0 to Lv11, separated by commas</Label>
              <Input id={`${id}-table`} value={draft.table} onChange={(e) => set({ table: e.target.value })} />
            </div>
          ) : (
            <>
              {field('baseline', 'Baseline (Lv0; empty takes the latest Lv0 result)', { inputMode: 'decimal' })}
              {field('final', 'Final value (Lv11)', { inputMode: 'decimal' })}
              {field('roundingUnit', 'Rounding unit', { inputMode: 'decimal' })}
            </>
          )}
        </div>
      )}
      {draft.kind === 'hold' && (
        <div className="grid gap-3 sm:grid-cols-2">
          {field('bandMin', 'Lowest value', { inputMode: 'decimal' })}
          {field('bandMax', 'Highest value', { inputMode: 'decimal' })}
        </div>
      )}
      {draft.kind === 'milestone' && (
        <div className="flex flex-col gap-2">
          <Label htmlFor={`${id}-items`}>Items, one per line: level | key | title</Label>
          <Textarea id={`${id}-items`} rows={5} value={draft.items} onChange={(e) => set({ items: e.target.value })} placeholder="1 | first_item | First item" />
        </div>
      )}
      {targets && (
        <p className="text-meta text-muted-foreground tabular-nums">
          Targets: {targetsLine(targets, draft.unit)}
        </p>
      )}
      <div>
        <Button type="button" variant="outline" onClick={onRemove}>
          Remove {draft.label || 'this metric'}
        </Button>
      </div>
    </fieldset>
  );
}

/** The setup screen, shown until the plan is fixed. */
export function LevelSetup({ view }: { view: LevelView }) {
  const [lv0Start, setLv0Start] = useState(view.lv0Start);
  const [lv1Start, setLv1Start] = useState(view.lv1Start);
  const [drafts, setDrafts] = useState<Draft[]>(view.metrics.length ? view.metrics.map(draftOf) : [{ ...blank }]);
  const [error, setError] = useState<string | null>(null);
  const client = useQueryClient();
  const invalidate = [apiKey(LEVEL_PATH)];
  // Fixing uses the saved setup, so it waits until the form shows exactly that (#1787).
  const setupBody = (lv0: string, lv1: string, rows: Draft[]) => JSON.stringify([lv0, lv1, rows.map(metricBody)]);
  const unsaved = setupBody(lv0Start, lv1Start, drafts) !== setupBody(view.lv0Start, view.lv1Start, view.metrics.map(draftOf));
  const fixRef = useRef<HTMLButtonElement>(null);
  const [fixing, setFixing] = useState(false);
  const saveRef = useRef<HTMLButtonElement>(null);
  const [confirming, setConfirming] = useState(false);
  // Saved metrics that are no longer in the form and have results, which a save would delete (#1786).
  const removed = view.metrics
    .filter((m) => !drafts.some((d) => d.id === m.id))
    .map((m) => ({ id: m.id, label: m.label, count: view.results.filter((r) => r.metricId === m.id).length }))
    .filter((m) => m.count > 0);
  const save = useApiMutation<LevelView, number[]>((confirmRemoved) => ({ path: `${LEVEL_PATH}/setup`, method: 'PUT', body: { lv0Start, lv1Start, metrics: drafts.map(metricBody), confirmRemoved } }), {
    invalidate,
    onSuccess: (saved) => {
      setError(null);
      // A new metric gets its id, so a later rename is not a removal. Edits made meanwhile stay.
      setDrafts((current) => current.map((d) => (d.id === null ? { ...d, id: saved.metrics.find((m) => m.key === d.key.trim())?.id ?? null } : d)));
    },
    onError: (e) => {
      setError(e.message);
      // The results may have changed on another device: read them again, so the next save can ask about them.
      if (e.status === 409) void client.invalidateQueries({ queryKey: apiKey(LEVEL_PATH) });
    },
  });
  const fix = useApiMutation<LevelView>(() => ({ path: `${LEVEL_PATH}/plan` }), { invalidate, onError: (e) => setError(e.message) });
  const record = useApiMutation<unknown, { metricId: number; value: number; date: string }>((r) => ({ path: `${LEVEL_PATH}/results`, body: { metricId: r.metricId, level: 0, value: r.value, measuredOn: r.date } }), {
    invalidate,
    onError: (e) => setError(e.message),
  });

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader>
          <CardTitle>Lv0 setup</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <p className="text-body-sm text-muted-foreground">
            Lv0 is the measurement period. Enter each metric, record what you measure, and fix the plan when the baselines are known. After that, a change needs a reason and is kept in the plan history.
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            {/* A visible label above each date, like the metric fields (#1282). */}
            <div className="flex flex-col gap-2">
              <Label htmlFor="level-lv0-start">Lv0 starts on</Label>
              <DateField id="level-lv0-start" label="Lv0 starts on" value={lv0Start} onValueChange={setLv0Start} />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="level-lv1-start">Lv1 starts on</Label>
              {/* A level is a calendar year, so only January 1 can be chosen (#1788). */}
              <NativeSelect id="level-lv1-start" value={lv1Start} onChange={(e) => setLv1Start(e.target.value)}>
                {lv1Starts(lv0Start, lv1Start).map((date) => (
                  <option key={date} value={date}>
                    {date}
                  </option>
                ))}
              </NativeSelect>
            </div>
          </div>
          {drafts.map((d, i) => (
            <MetricFields
              key={i}
              index={i}
              draft={d}
              onChange={(next) => setDrafts(drafts.map((old, j) => (j === i ? next : old)))}
              onRemove={() => setDrafts(drafts.filter((_, j) => j !== i))}
            />
          ))}
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" onClick={() => setDrafts([...drafts, { ...blank }])}>
              Add a metric
            </Button>
            <Button ref={saveRef} type="button" onClick={() => (removed.length ? setConfirming(true) : save.mutate([]))} disabled={save.isPending}>
              Save setup
            </Button>
            <ConfirmDialog
              open={confirming}
              onOpenChange={setConfirming}
              returnFocusRef={saveRef}
              title="Delete recorded results?"
              description={`Saving removes ${removed.map((m) => `${m.label} with ${m.count} recorded ${m.count === 1 ? 'result' : 'results'}`).join(', ')}. This cannot be undone.`}
              confirmLabel="Remove and save"
              onConfirm={() => save.mutate(removed.map((m) => m.id))}
            />
          </div>
          <Notice notice={error ? { kind: 'error', text: error } : undefined} />
        </CardContent>
      </Card>
      {view.metrics.some((m) => m.kind !== 'milestone') && (
        <Card>
          <CardHeader>
            <CardTitle>Lv0 measurements</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-6">
            {view.metrics
              .filter((m) => m.kind !== 'milestone')
              .map((m) => {
                const last = latestResult(view, m.id, 0);
                return (
                  <div key={m.id} className="flex flex-col gap-2">
                    <p className="text-body-sm">
                      {m.label}: {last ? `latest ${formatValue(last.value, m.unit)} on ${last.measuredOn}` : 'nothing recorded yet'}
                    </p>
                    <LevelResultEntry metric={m.label} level={0} unit={m.unit || 'value'} step={m.roundingUnit ?? 1} busy={record.isPending} today={view.today} onSubmit={({ value, date }) => record.mutate({ metricId: m.id, value, date })} />
                  </div>
                );
              })}
          </CardContent>
        </Card>
      )}
      <Card>
        <CardHeader>
          <CardTitle>Fix the plan</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <p id="level-fix-note" className="text-body-sm text-muted-foreground">
            {unsaved ? 'The setup has changes that are not saved. Save the setup first.' : 'Fixing makes the targets above version 1 of the plan. The setup cannot be opened again.'}
          </p>
          <div>
            <Button ref={fixRef} type="button" aria-describedby="level-fix-note" onClick={() => setFixing(true)} disabled={fix.isPending || unsaved || !view.metrics.length}>
              Fix the plan
            </Button>
          </div>
          <ConfirmDialog
            open={fixing}
            onOpenChange={setFixing}
            returnFocusRef={fixRef}
            title="Fix this plan?"
            description={
              <>
                <span className="block">The setup cannot be opened again. Later changes need a reason and are kept in the plan history.</span>
                <span className="mt-2 block">
                  Lv0 starts on {view.lv0Start}, Lv1 on {view.lv1Start}.
                </span>
                {view.metrics.map((m) => (
                  <span key={m.id} className="mt-2 block tabular-nums">
                    {m.label}: {planLine(view, m)}
                  </span>
                ))}
              </>
            }
            confirmLabel="Fix the plan"
            destructive={false}
            onConfirm={() => fix.mutate()}
          />
        </CardContent>
      </Card>
    </div>
  );
}
