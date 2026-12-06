// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/ai-assist/
import { ThumbsDownIcon, ThumbsUpIcon } from 'lucide-react';
import type * as React from 'react';

import { cn } from '../../lib/utils';
import { Button } from '../ui/button';

// Rate an answer (Atlas: response-feedback). Two toggle buttons, "Good answer" and "Bad answer", each with \`aria-pressed\`
// so the choice is announced and is not colour only; pressing the chosen one again clears it. A change is reported with
// \`onChange(value | null)\`. Keep it under the answer, not inside the message bubble.
type ResponseRating = 'up' | 'down';

function ResponseFeedback({
  value = null,
  onChange,
  label = 'Rate this answer',
  className,
  ...props
}: Omit<React.ComponentProps<'div'>, 'children' | 'onChange'> & {
  value?: ResponseRating | null | undefined;
  onChange: (value: ResponseRating | null) => void;
  label?: string | undefined;
}) {
  const option = (rating: ResponseRating, name: string, icon: React.ReactNode) => (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      aria-label={name}
      aria-pressed={value === rating}
      onClick={() => onChange(value === rating ? null : rating)}
      className={value === rating ? 'bg-accent text-accent-foreground' : undefined}
    >
      {icon}
    </Button>
  );
  return (
    <div
      data-slot="response-feedback"
      role="group"
      aria-label={label}
      className={cn('flex gap-1', className)}
      {...props}
    >
      {option('up', 'Good answer', <ThumbsUpIcon aria-hidden />)}
      {option('down', 'Bad answer', <ThumbsDownIcon aria-hidden />)}
    </div>
  );
}

export { ResponseFeedback, type ResponseRating };
