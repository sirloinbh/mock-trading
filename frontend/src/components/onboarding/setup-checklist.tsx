// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/onboarding/
import { useId } from 'react';

import { ConfirmIcon, RadioDotIcon } from '../../lib/icons';
import { cn } from '../../lib/utils';
import { ProgressBar } from '../progress-bar/progress-bar';
import { Button } from '../ui/button';

type SetupStep = {
  id: string;
  label: string;
  description?: string | undefined;
  done: boolean;
  /** The button that does the step; hidden once the step is done. */
  action?: { label: string; onClick: () => void } | undefined;
};

// A short list of what is left to set up (Atlas: setup-checklist), with how far along the owner is. Done steps stay
// in the list, checked, so progress is visible; the status is text as well as an icon. When every step is done the
// app can hide the card, or show `doneMessage`. Keep it to about five steps.
function SetupChecklist({
  title = 'Get set up',
  steps,
  doneMessage = 'All set.',
}: {
  title?: string | undefined;
  steps: readonly SetupStep[];
  doneMessage?: string | undefined;
}) {
  const titleId = useId();
  const done = steps.filter((step) => step.done).length;
  const complete = steps.length > 0 && done === steps.length;
  return (
    <section
      data-slot="setup-checklist"
      aria-labelledby={titleId}
      className="flex flex-col gap-3 rounded-lg border bg-card p-4"
    >
      <h2 id={titleId} className="text-body font-medium">
        {title}
      </h2>
      <ProgressBar
        label="Setup progress"
        value={done}
        max={Math.max(steps.length, 1)}
        valueText={`${done} of ${steps.length} done`}
      />
      {complete ? <p className="text-body-sm text-muted-foreground">{doneMessage}</p> : null}
      <ul className="flex flex-col divide-y divide-border">
        {steps.map((step) => {
          const Icon = step.done ? ConfirmIcon : RadioDotIcon;
          return (
            <li key={step.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-2">
              <Icon
                aria-hidden
                className={cn(
                  'size-4 shrink-0',
                  step.done ? 'text-success' : 'text-muted-foreground',
                )}
              />
              <div className="min-w-0 flex-1 basis-40">
                <p className={cn('text-body-sm font-medium', step.done && 'text-muted-foreground')}>
                  {step.label}
                  <span className="sr-only">{step.done ? ' (done)' : ' (to do)'}</span>
                </p>
                {step.description ? (
                  <p className="text-caption text-muted-foreground">{step.description}</p>
                ) : null}
              </div>
              {!step.done && step.action ? (
                <Button variant="outline" size="sm" onClick={step.action.onClick}>
                  {step.action.label}
                </Button>
              ) : null}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export { SetupChecklist, type SetupStep };
