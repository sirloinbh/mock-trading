// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/inline-edit/
import * as React from 'react';

import { EditIcon } from '../../lib/icons';
import { cn } from '../../lib/utils';
import { Input } from '../ui/input';
import { AutosaveIndicator, type AutosaveStatus } from './autosave-indicator';

// Inline Edit (UI Pattern Atlas): a simple one-line field is read as text and edited in place, with no form and no Save button. Pressing the text
// (or Enter on it) opens the field; Enter or leaving the field saves, Escape puts the old value back. Nothing is sent when the value did not change.
// `validate` returns a message to keep the field open; `onSave` may be async: while it runs the field stays, and a failure keeps the field open
// with "Could not save" and a Retry. `AutosaveIndicator` shows Saving, then Saved. Use a form for several fields that belong together.

type InlineEditProps = {
  value: string;
  onSave: (value: string) => void | Promise<unknown>;
  /** Names the field for screen readers and the edit button: "Edit Name". */
  label: string;
  /** Returns a message when the value is not acceptable. */
  validate?: (value: string) => string | undefined;
  /** Shown when the value is empty. */
  placeholder?: string | undefined;
  className?: string | undefined;
};

function InlineEdit({
  value,
  onSave,
  label,
  validate,
  placeholder = 'Add',
  className,
}: InlineEditProps) {
  const [editing, setEditing] = React.useState(false);
  const [draft, setDraft] = React.useState(value);
  const [status, setStatus] = React.useState<AutosaveStatus>('idle');
  const [problem, setProblem] = React.useState<string | undefined>();
  const rootRef = React.useRef<HTMLDivElement>(null);
  const buttonRef = React.useRef<HTMLButtonElement>(null);
  const fieldRef = React.useRef<HTMLInputElement>(null);
  const cancelled = React.useRef(false);
  const errorId = React.useId();
  const busy = status === 'saving';

  // Opening the field is the person's own action, so focus follows it.
  React.useEffect(() => {
    if (editing) fieldRef.current?.focus();
  }, [editing]);

  const begin = () => {
    cancelled.current = false;
    setDraft(value);
    setProblem(undefined);
    setStatus('idle');
    setEditing(true);
  };

  const finish = () => {
    setEditing(false);
    requestAnimationFrame(() => {
      // The field is gone, so focus is on the page, or on the dialog around it that caught the focus: take it to the edit
      // button. On another control the person has moved on, by Tab, a click or during a slow save, and it stays (#371).
      const root = rootRef.current;
      const active = document.activeElement;
      if (!root || (active && !active.contains(root) && !root.contains(active))) return;
      buttonRef.current?.focus();
    });
  };

  const commit = () => {
    if (busy) return;
    const next = draft.trim();
    const message = validate?.(next);
    if (message) {
      setProblem(message);
      return;
    }
    setProblem(undefined);
    if (next === value) {
      setStatus('idle');
      finish();
      return;
    }
    const result = onSave(next);
    if (!(result instanceof Promise)) {
      setStatus('saved');
      finish();
      return;
    }
    setStatus('saving');
    result.then(
      () => {
        setStatus('saved');
        finish();
      },
      (error: unknown) => {
        console.error('InlineEdit: onSave failed', error);
        setStatus('error');
      },
    );
  };

  const cancel = () => {
    cancelled.current = true;
    setProblem(undefined);
    setStatus('idle');
    finish();
  };

  return (
    <div ref={rootRef} data-slot="inline-edit" className={cn('grid gap-1', className)}>
      {editing ? (
        <Input
          ref={fieldRef}
          aria-label={label}
          aria-invalid={problem ? true : undefined}
          aria-describedby={problem ? errorId : undefined}
          value={draft}
          disabled={busy}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              commit();
            } else if (event.key === 'Escape') {
              event.preventDefault();
              cancel();
            }
          }}
          onBlur={() => {
            if (!cancelled.current && status !== 'error') commit();
          }}
        />
      ) : (
        <button
          ref={buttonRef}
          type="button"
          aria-label={`Edit ${label}`}
          onClick={begin}
          className={cn(
            'group flex min-h-10 w-full cursor-pointer items-center gap-2 rounded-md px-3 py-1 text-left text-body hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none pointer-coarse:min-h-12',
            value === '' && 'text-muted-foreground',
          )}
        >
          <span className="min-w-0 flex-1 truncate">{value === '' ? placeholder : value}</span>
          <EditIcon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
        </button>
      )}
      {problem ? (
        <p id={errorId} role="alert" className="text-caption text-destructive">
          {problem}
        </p>
      ) : null}
      <AutosaveIndicator status={status} onRetry={status === 'error' ? commit : undefined} />
    </div>
  );
}

export { InlineEdit };
export type { InlineEditProps };
