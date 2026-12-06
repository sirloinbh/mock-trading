// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/ai-agent/
import * as React from 'react';

import { cn } from '../../lib/utils';
import { Button } from '../ui/button';

// A request to run a tool that changes data (Atlas: tool-approval). It says which tool and app, shows what will change
// as a list of label and value rows (`changes`), and asks Allow or Refuse. The decision is final: after it the buttons
// give way to a line with the outcome. Focus moves to Allow when the request appears, so a keyboard user can answer at
// once; Escape is not a shortcut for either answer. Read-only tools do not need approval; show them as an AgentStep.
type ToolApprovalChange = { label: string; value: React.ReactNode };

type ToolApprovalProps = Omit<React.ComponentProps<'section'>, 'children' | 'title'> & {
  tool: string;
  app?: string | undefined;
  /** One sentence: what the assistant wants to do. */
  summary: string;
  changes?: ToolApprovalChange[] | undefined;
  /** `waiting` shows the buttons; the others show the outcome. */
  status?: 'waiting' | 'approved' | 'refused' | undefined;
  onApprove?: (() => void) | undefined;
  onRefuse?: (() => void) | undefined;
  approveLabel?: string | undefined;
  refuseLabel?: string | undefined;
  /** Use for a delete or any change that cannot be undone. */
  destructive?: boolean | undefined;
  autoFocus?: boolean | undefined;
};

function ToolApproval({
  tool,
  app,
  summary,
  changes = [],
  status = 'waiting',
  onApprove,
  onRefuse,
  approveLabel = 'Allow',
  refuseLabel = 'Refuse',
  destructive = false,
  autoFocus = true,
  className,
  ...props
}: ToolApprovalProps) {
  const headingId = React.useId();
  const allow = React.useRef<HTMLButtonElement>(null);
  React.useEffect(() => {
    if (autoFocus && status === 'waiting') allow.current?.focus();
  }, [autoFocus, status]);
  return (
    <section
      data-slot="tool-approval"
      data-status={status}
      aria-labelledby={headingId}
      className={cn(
        'grid gap-3 rounded-lg border p-3',
        destructive && 'border-destructive/50',
        className,
      )}
      {...props}
    >
      <div>
        <h3 id={headingId} className="text-body-sm font-medium">
          {app ? `${app}: ` : ''}
          {tool}
        </h3>
        <p className="text-body-sm">{summary}</p>
      </div>
      {changes.length > 0 ? (
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 rounded-md bg-muted/40 p-2 text-body-sm">
          {changes.map((change) => (
            <React.Fragment key={change.label}>
              <dt className="text-muted-foreground">{change.label}</dt>
              <dd className="break-words">{change.value}</dd>
            </React.Fragment>
          ))}
        </dl>
      ) : null}
      {status === 'waiting' ? (
        <div className="flex gap-2" role="group" aria-label={`Confirm ${tool}`}>
          <Button
            ref={allow}
            size="sm"
            variant={destructive ? 'destructive' : 'default'}
            onClick={onApprove}
          >
            {approveLabel}
          </Button>
          <Button size="sm" variant="outline" onClick={onRefuse}>
            {refuseLabel}
          </Button>
        </div>
      ) : (
        <p role="status" className="text-caption text-muted-foreground">
          {status === 'approved' ? 'Allowed' : 'Refused'}
        </p>
      )}
    </section>
  );
}

export { ToolApproval, type ToolApprovalChange, type ToolApprovalProps };
