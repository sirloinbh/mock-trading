// Managed file. Edit it in sirloinbh/project-standards templates/query/frontend/src/level/
// Records a result of one metric, on the Level page and for Lv0 on the setup screen, and lists the recorded ones, so a wrong one
// can be found and deleted (project-standards #1792, #1793).
import { useRef, useState } from 'react';

import { levelName } from '../components/goal-level/level-format';
import { LevelResultEntry } from '../components/goal-level/level-result-entry';
import { Button } from '../components/ui/button';
import { ConfirmDialog } from '../components/ui/confirm-dialog';
import { Notice } from '../components/ui/notice';
import { formatDate } from '../lib/format';
import { apiKey, useApiMutation } from '../lib/query';
import { useNotice } from '../lib/use-notice';
import { formatValue, LEVEL_PATH, type LevelMetric, type LevelResult, type LevelView, previewStatus } from './level-model';

type NewResult = { level: number; value: number; date: string };

/** `level` fixes the level and hides the choice. Without it a past level can be completed late (ADR-0032 section 4). */
export function RecordResult({ view, metric, level }: { view: LevelView; metric: LevelMetric; level?: number }) {
  const { notice, status, error, clear } = useNotice();
  const record = useApiMutation<unknown, NewResult>((r) => ({ path: `${LEVEL_PATH}/results`, body: { metricId: metric.id, level: r.level, value: r.value, measuredOn: r.date } }), {
    invalidate: [apiKey(LEVEL_PATH)],
    onSuccess: (_, r) => status(`Result saved for ${levelName(r.level)}.`),
    onError: error,
  });
  return (
    <div className="flex flex-col gap-4">
      <LevelResultEntry
        metric={metric.label}
        level={level ?? view.currentLevel}
        levels={level === undefined ? view.ladder.slice(0, view.currentLevel + 1) : undefined}
        unit={metric.unit || 'value'}
        step={metric.roundingUnit ?? 1}
        today={view.today}
        previewStatus={(value, at) => previewStatus(view, metric, at, value)}
        onSubmit={(result) => {
          clear();
          return record.mutateAsync(result);
        }}
        busy={record.isPending}
      />
      <Notice notice={notice} />
    </div>
  );
}

/** Rows shown before "Show all": a metric measured every week has hundreds of them. */
const FIRST = 5;

export function RecordedResults({ view, metric }: { view: LevelView; metric: LevelMetric }) {
  const [all, setAll] = useState(false);
  const [target, setTarget] = useState<LevelResult | null>(null);
  const { notice, status, error } = useNotice();
  const heading = useRef<HTMLHeadingElement>(null);
  // Focus goes back to the button after "Cancel", and to the heading after a delete, which removes the button.
  const returnFocus = useRef<HTMLElement | null>(null);
  const remove = useApiMutation<unknown, number>((id) => ({ path: `${LEVEL_PATH}/results/${id}`, method: 'DELETE' }), {
    invalidate: [apiKey(LEVEL_PATH)],
    onSuccess: () => status('Result deleted.'),
    onError: error,
  });
  // The latest measured day first, then the latest entry.
  const results = view.results.filter((r) => r.metricId === metric.id && r.itemKey === null).sort((a, b) => b.measuredOn.localeCompare(a.measuredOn) || b.id - a.id);
  const name = (r: LevelResult) => `${formatValue(r.value, metric.unit) ?? ''} of ${formatDate(r.measuredOn)}`;
  return (
    <section aria-labelledby={`results-${metric.id}`} className="flex flex-col gap-2">
      <h3 id={`results-${metric.id}`} ref={heading} tabIndex={-1} className="text-body-sm font-medium outline-none">
        Recorded results
      </h3>
      {results.length === 0 ? (
        <p className="text-body-sm text-muted-foreground">Nothing recorded yet.</p>
      ) : (
        <ul className="divide-y">
          {(all ? results : results.slice(0, FIRST)).map((r) => (
            <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <span className="text-body-sm tabular-nums">
                {levelName(r.level)} · {formatValue(r.value, metric.unit)} · {formatDate(r.measuredOn)}
              </span>
              <Button
                variant="outline"
                aria-label={`Delete ${name(r)}`}
                onClick={(event) => {
                  returnFocus.current = event.currentTarget;
                  setTarget(r);
                }}
              >
                Delete
              </Button>
            </li>
          ))}
        </ul>
      )}
      {results.length > FIRST && (
        <div>
          <Button variant="outline" aria-expanded={all} onClick={() => setAll(!all)}>
            {all ? 'Show fewer' : `Show all ${results.length}`}
          </Button>
        </div>
      )}
      <Notice notice={notice} />
      <ConfirmDialog
        open={target !== null}
        onOpenChange={(open) => !open && setTarget(null)}
        returnFocusRef={returnFocus}
        title="Delete this result?"
        description={target ? `${metric.label}, ${levelName(target.level)}: ${name(target)}. The level status is computed again without it.` : undefined}
        onConfirm={() => {
          if (!target) return;
          returnFocus.current = heading.current;
          remove.mutate(target.id);
        }}
      />
    </section>
  );
}
