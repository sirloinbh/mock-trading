// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/form-errors/
import { type MouseEvent, useEffect, useId, useRef } from 'react';

import { cn } from '../../lib/utils';
import { fieldErrorId } from '../ui/field-props';

// The text stays in the foreground colour, as in AlertBanner: destructive text on its own tint is under the 4.5:1 AA minimum.
// The list of everything wrong after a form was submitted (UI Pattern Atlas: Error Summary). It takes keyboard focus, so a screen reader reads it,
// and each line is a link that moves focus to the field. The Atlas map skips Shake on Error: the message is the signal, not the motion.

type SummaryError = {
  /** The field name, the same one `FieldError` and `invalidProps` got. */
  name: string;
  message: string;
  /** The field's label, shown before the message: "Weight: Enter a number". */
  label?: string | undefined;
};

/** The control that `invalidProps(name, message)` marked, or else the message itself. */
function fieldTarget(name: string): HTMLElement | null {
  const id = fieldErrorId(name);
  return (
    document.querySelector<HTMLElement>(`[aria-describedby~="${id}"]`) ??
    document.getElementById(id)
  );
}

/**
 * Shown after a failed submit: a heading and one link per error. Renders nothing without errors. It takes focus when it appears, and again
 * whenever `focusKey` changes (pass the number of submit attempts, so a second failed submit is announced too).
 */
function ErrorSummary({
  errors,
  title = 'Fix these before saving',
  focusKey,
  headingLevel: Heading = 'h2',
  className,
}: {
  errors: SummaryError[];
  title?: string | undefined;
  focusKey?: number | undefined;
  headingLevel?: 'h2' | 'h3' | 'h4' | undefined;
  className?: string | undefined;
}) {
  const ref = useRef<HTMLElement>(null);
  const titleId = useId();
  const has = errors.length > 0;
  useEffect(() => {
    if (has) ref.current?.focus();
  }, [has, focusKey]);

  if (!has) return null;

  const go = (event: MouseEvent, name: string) => {
    event.preventDefault();
    const target = fieldTarget(name);
    if (!target) return;
    target.scrollIntoView?.({ block: 'center' });
    if (target.matches('input, select, textarea, button, [tabindex]')) target.focus();
  };

  return (
    <section
      ref={ref}
      tabIndex={-1}
      aria-labelledby={titleId}
      data-slot="error-summary"
      className={cn(
        'rounded-md border border-l-4 border-destructive/40 border-l-destructive bg-destructive/10 px-4 py-3 text-body-sm text-foreground outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50',
        className,
      )}
    >
      <Heading id={titleId} className="text-body-sm font-semibold">
        {title}
      </Heading>
      <ul className="mt-1 flex flex-col">
        {errors.map((error) => (
          <li key={error.name}>
            <a
              href={`#${fieldErrorId(error.name)}`}
              onClick={(event) => go(event, error.name)}
              className="inline-flex min-h-10 items-center rounded-sm text-foreground underline underline-offset-4 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 pointer-coarse:min-h-12"
            >
              {error.label ? `${error.label}: ${error.message}` : error.message}
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}

export { ErrorSummary };
export type { SummaryError };
