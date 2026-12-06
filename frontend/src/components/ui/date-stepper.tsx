// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/ui/
import { type ReactNode, useState } from 'react';

import { NextIcon, PreviousIcon } from '../../lib/icons';
import { cn } from '../../lib/utils';
import { Button } from './button';
import { DateField } from './date-field';
import { isDate } from './date-fields';

// #224: the anchor date of a period, with optional previous/next buttons around it.
// Without onMove only the date input is shown (e.g. a page that only picks a date).
export function DateStepper({
  label,
  value,
  onValueChange,
  onMove,
  previousLabel = 'Previous period',
  nextLabel = 'Next period',
  className,
}: {
  label: string;
  value: string;
  onValueChange: (date: string) => void;
  onMove?: ((direction: -1 | 1) => void) | undefined;
  previousLabel?: string | undefined;
  nextLabel?: string | undefined;
  className?: string | undefined;
}) {
  // What is typed so far. Only a whole valid date moves the anchor; a half-typed or cleared field
  // keeps the current date, and leaving the field shows the current date again.
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <div data-slot="date-stepper" className={cn('flex items-center gap-1', className)}>
      {onMove && (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={previousLabel}
          className="text-muted-foreground"
          onClick={() => onMove(-1)}
        >
          <PreviousIcon />
        </Button>
      )}
      <DateField
        label={label}
        required
        className="w-52 max-[359px]:w-40"
        value={draft ?? value}
        onValueChange={(next) => {
          if (isDate(next)) {
            setDraft(null);
            onValueChange(next);
          } else {
            setDraft(next);
          }
        }}
        onBlur={() => setDraft(null)}
      />
      {onMove && (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={nextLabel}
          className="text-muted-foreground"
          onClick={() => onMove(1)}
        >
          <NextIcon />
        </Button>
      )}
    </div>
  );
}

// #224: the chosen period's first and last day with a short note after it.
export function RangeSummary({
  from,
  to,
  children,
  className,
}: {
  from: string;
  to: string;
  children?: ReactNode | undefined;
  className?: string | undefined;
}) {
  return (
    <p data-slot="range-summary" className={cn('mt-4 mb-4 text-meta text-foreground', className)}>
      {from} — {to}
      {children && ' '}
      {children && <span className="ml-2 text-muted-foreground">{children}</span>}
    </p>
  );
}
