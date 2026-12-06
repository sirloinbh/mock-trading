// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/success/
import * as React from 'react';

import { cn } from '../../lib/utils';
import { Confetti } from './confetti';
import { SuccessCheckmark } from './success-checkmark';

// The screen after a finished action: the checkmark, one title, an optional line, and the next step (UI Pattern Atlas:
// success-screen). It is announced politely (`role="status"`). `celebrate` adds one confetti burst for a goal level reached;
// leave it off for an ordinary save. The title is the spoken result, so the checkmark is decorative here.
function SuccessScreen({
  title,
  description,
  action,
  celebrate = false,
  headingLevel: Heading = 'h2',
  className,
  ...props
}: Omit<React.ComponentProps<'section'>, 'title'> & {
  title: string;
  description?: React.ReactNode | undefined;
  /** The next step, usually a Button. */
  action?: React.ReactNode | undefined;
  celebrate?: boolean | undefined;
  headingLevel?: 'h2' | 'h3' | 'h4' | undefined;
}) {
  const [bursting, setBursting] = React.useState(celebrate);
  return (
    <section
      data-slot="success-screen"
      role="status"
      className={cn(
        'relative flex flex-col items-center justify-center gap-3 rounded-xl border px-6 py-10 text-center',
        className,
      )}
      {...props}
    >
      <Confetti active={celebrate && bursting} onDone={() => setBursting(false)} />
      <SuccessCheckmark decorative size={56} />
      <Heading className="text-body font-semibold">{title}</Heading>
      {description ? (
        <p className="max-w-sm text-body-sm text-muted-foreground">{description}</p>
      ) : null}
      {action ? <div className="mt-2">{action}</div> : null}
    </section>
  );
}

export { SuccessScreen };
