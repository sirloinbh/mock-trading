// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/inline-edit/
import { cn } from '../../lib/utils';
import { Button } from '../ui/button';
import { Spinner } from '../ui/spinner';

// Autosave Indicator (UI Pattern Atlas): tells the person whether a change made without a Save button has been kept. The region is always in
// the page and announces politely, so a screen reader hears "Saving", then "Saved" or "Could not save". `idle` shows nothing. After an error
// `onRetry` adds a Retry button. The words carry the state; the spinner is only decoration.

type AutosaveStatus = 'idle' | 'saving' | 'saved' | 'error';

function AutosaveIndicator({
  status,
  onRetry,
  className,
}: {
  status: AutosaveStatus;
  /** Shown after an error. */
  onRetry?: (() => void) | undefined;
  className?: string | undefined;
}) {
  return (
    <span
      role="status"
      data-slot="autosave-indicator"
      data-status={status}
      className={cn(
        'inline-flex min-h-5 items-center gap-2 text-caption text-muted-foreground',
        status === 'error' && 'text-destructive',
        className,
      )}
    >
      {/* Each text has its own element: page translation replaces bare text, and React cannot remove it then (#340). */}
      {status === 'saving' ? (
        <>
          <Spinner size="sm" label="" role="presentation" aria-hidden />
          <span>Saving</span>
        </>
      ) : null}
      {status === 'saved' ? <span>Saved</span> : null}
      {status === 'error' ? (
        <>
          <span>Could not save</span>
          {onRetry ? (
            <Button type="button" variant="link" size="sm" onClick={onRetry}>
              Retry
            </Button>
          ) : null}
        </>
      ) : null}
    </span>
  );
}

export { AutosaveIndicator };
export type { AutosaveStatus };
