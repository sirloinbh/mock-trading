// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/success/
import * as React from 'react';

import { useReducedMotion } from '../../lib/use-reduced-motion';
import { cn } from '../../lib/utils';

// A circle and a check drawn in one after the other when a record is saved (UI Pattern Atlas: success-checkmark). It says
// "Saved" to screen readers (`role="status"`, polite) through `label`; give `decorative` when a heading next to it already
// says the same, so the result is not announced twice. Under reduced motion both strokes are complete at once.
function SuccessCheckmark({
  label = 'Saved',
  decorative = false,
  size = 48,
  className,
  ...props
}: Omit<React.ComponentProps<'span'>, 'children'> & {
  label?: string | undefined;
  decorative?: boolean | undefined;
  /** Width and height in pixels. */
  size?: number | undefined;
}) {
  const reduced = useReducedMotion();
  const [drawn, setDrawn] = React.useState(false);
  React.useEffect(() => {
    const frame = requestAnimationFrame(() => setDrawn(true));
    return () => cancelAnimationFrame(frame);
  }, []);
  const complete = reduced || drawn;
  const stroke =
    'transition-[stroke-dashoffset] duration-[var(--duration-slow)] ease-[var(--ease-out)] motion-reduce:transition-none';
  return (
    <span
      data-slot="success-checkmark"
      data-state={complete ? 'drawn' : 'drawing'}
      role={decorative ? undefined : 'status'}
      aria-hidden={decorative ? true : undefined}
      className={cn('inline-flex text-success', className)}
      {...props}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 48 48"
        width={size}
        height={size}
        fill="none"
        stroke="currentColor"
        strokeWidth={3}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <circle
          cx="24"
          cy="24"
          r="21"
          pathLength={1}
          strokeDasharray={1}
          strokeDashoffset={complete ? 0 : 1}
          className={stroke}
        />
        <path
          d="M14 25l7 7 13-15"
          pathLength={1}
          strokeDasharray={1}
          strokeDashoffset={complete ? 0 : 1}
          className={stroke}
          style={{ transitionDelay: reduced ? undefined : 'var(--duration-normal)' }}
        />
      </svg>
      {decorative ? null : <span className="sr-only">{label}</span>}
    </span>
  );
}

export { SuccessCheckmark };
