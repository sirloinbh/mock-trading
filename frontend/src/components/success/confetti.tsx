// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/success/
import * as React from 'react';

import { useReducedMotion } from '../../lib/use-reduced-motion';
import { cn } from '../../lib/utils';

// A short burst of paper pieces for a goal level reached (UI Pattern Atlas: confetti). It fills the nearest positioned
// parent, ignores the pointer, and is hidden from screen readers: say the result in text next to it (SuccessScreen does).
// It plays once each time `active` turns true and calls `onDone` when it ends; under reduced motion it renders nothing and
// calls `onDone` at once. Pieces are placed by a fixed formula, not at random, so the same burst looks the same every time.
const COLORS = ['bg-primary', 'bg-success', 'bg-warning', 'bg-destructive', 'bg-muted-foreground'];
const GOLDEN_ANGLE = 137.5;
export const MAX_CONFETTI = 60;

function piece(index: number) {
  const angle = ((index * GOLDEN_ANGLE) % 360) * (Math.PI / 180);
  const reach = 70 + ((index * 37) % 90);
  return {
    x: Math.round(Math.cos(angle) * reach),
    // The burst rises first and the pieces drift down, so the vertical travel is lifted a little.
    y: Math.round(Math.sin(angle) * reach) - 24,
    turn: (index * 53) % 360,
    size: 6 + (index % 3) * 2,
    color: COLORS[index % COLORS.length],
  };
}

function Confetti({
  active,
  count = 24,
  duration = 1400,
  onDone,
  className,
}: {
  active: boolean;
  /** Number of pieces, 1 to 60. */
  count?: number | undefined;
  /** Milliseconds from the start to the end of the burst. */
  duration?: number | undefined;
  onDone?: (() => void) | undefined;
  className?: string | undefined;
}) {
  const reduced = useReducedMotion();
  const [flying, setFlying] = React.useState(false);
  const done = React.useRef(onDone);
  React.useEffect(() => {
    done.current = onDone;
  });

  React.useEffect(() => {
    if (!active) return;
    if (reduced) {
      done.current?.();
      return;
    }
    const frame = requestAnimationFrame(() => setFlying(true));
    const timer = setTimeout(() => done.current?.(), duration);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
      setFlying(false);
    };
  }, [active, reduced, duration]);

  if (!active || reduced) return null;
  const pieces = Array.from(
    { length: Math.min(Math.max(1, Math.round(count)), MAX_CONFETTI) },
    (_, i) => piece(i),
  );
  return (
    <div
      data-slot="confetti"
      aria-hidden="true"
      className={cn('pointer-events-none absolute inset-0 overflow-hidden', className)}
    >
      {pieces.map((p, i) => (
        <span
          key={i}
          data-slot="confetti-piece"
          className={cn(
            'absolute top-1/2 left-1/2 rounded-[2px] transition-[transform,opacity] ease-[var(--ease-out)]',
            p.color,
          )}
          style={{
            width: p.size,
            height: p.size * 0.6,
            transitionDuration: `${duration}ms`,
            opacity: flying ? 0 : 1,
            transform: flying
              ? `translate(${p.x}px, ${p.y + 90}px) rotate(${p.turn + 360}deg)`
              : `translate(0, 0) rotate(${p.turn}deg)`,
          }}
        />
      ))}
    </div>
  );
}

export { Confetti };
