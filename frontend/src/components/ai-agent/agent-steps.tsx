// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/ai-agent/
import type * as React from 'react';

import { CloseIcon, ConfirmIcon, ErrorIcon, LoadingIcon, RadioDotIcon } from '../../lib/icons';
import { cn } from '../../lib/utils';

// The steps of a turn that uses several tools (Atlas: agent-steps). Each step has an icon and the state in words, so
// the state is not colour only; a running step spins only when motion is allowed. A summary line ("2 of 4 steps
// done") is a polite status region, so a screen reader hears the progress without every change. `detail` is a short
// result or reason under the step label.
type AgentStepStatus = 'pending' | 'running' | 'done' | 'failed' | 'refused';

type AgentStep = {
  id: string | number;
  label: string;
  status: AgentStepStatus;
  detail?: React.ReactNode | undefined;
};

const STATUS_TEXT: Record<AgentStepStatus, string> = {
  pending: 'Waiting',
  running: 'Running',
  done: 'Done',
  failed: 'Failed',
  refused: 'Refused',
};

function StepIcon({ status }: { status: AgentStepStatus }) {
  switch (status) {
    case 'running':
      return <LoadingIcon aria-hidden className="size-4 text-primary motion-safe:animate-spin" />;
    case 'done':
      return <ConfirmIcon aria-hidden className="size-4 text-success" />;
    case 'failed':
      return <ErrorIcon aria-hidden className="size-4 text-destructive" />;
    case 'refused':
      return <CloseIcon aria-hidden className="size-4 text-muted-foreground" />;
    default:
      return <RadioDotIcon aria-hidden className="size-4 text-muted-foreground" />;
  }
}

function AgentSteps({
  steps,
  label = 'Steps',
  className,
  ...props
}: Omit<React.ComponentProps<'div'>, 'children'> & { steps: AgentStep[]; label?: string }) {
  const done = steps.filter((step) => step.status === 'done').length;
  return (
    <div data-slot="agent-steps" className={cn('grid gap-2', className)} {...props}>
      <p role="status" className="text-caption text-muted-foreground">
        {done} of {steps.length} {steps.length === 1 ? 'step' : 'steps'} done
      </p>
      <ol aria-label={label} className="grid gap-2">
        {steps.map((step) => (
          <li
            key={step.id}
            data-slot="agent-step"
            data-status={step.status}
            className="grid grid-cols-[1rem_1fr] items-start gap-x-2 text-body-sm"
          >
            <span className="translate-y-0.5">
              <StepIcon status={step.status} />
            </span>
            <span>
              <span className="font-medium">{step.label}</span>
              <span className="text-caption text-muted-foreground">
                {' '}
                · {STATUS_TEXT[step.status]}
              </span>
              {step.detail ? (
                <span className="block text-muted-foreground">{step.detail}</span>
              ) : null}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}

export { type AgentStep, AgentSteps, type AgentStepStatus };
