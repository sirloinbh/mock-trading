// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/scroll-aids/
import { useEffect, useState } from 'react';

import { BackToTopIcon } from '../../lib/icons';
import { cn } from '../../lib/utils';
import { Button } from '../ui/button';

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// A button that appears after you scroll down a long page and takes you back to the top (Atlas: back-to-top). It shows
// once the page is scrolled past `threshold` pixels (default 400, about a screen). The jump is smooth unless the user
// asks for less motion. Afterwards focus moves to `#main` (the app shell's content area) so keyboard users continue
// at the top instead of on a button that has just disappeared. It is fixed to the bottom right and keeps clear of the
// home indicator; over the bottom tab bar pass `className="bottom-20"`. To scroll an inner area instead of the page,
// pass it as `target`.
function BackToTop({
  threshold = 400,
  label = 'Back to top',
  target,
  className,
}: {
  threshold?: number | undefined;
  label?: string | undefined;
  /** The scrolling element; the page when omitted. */
  target?: HTMLElement | null | undefined;
  className?: string | undefined;
}) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const source: HTMLElement | Window = target ?? window;
    const offset = () => (target ? target.scrollTop : window.scrollY);
    const update = () => setVisible(offset() > threshold);
    update();
    source.addEventListener('scroll', update, { passive: true });
    return () => source.removeEventListener('scroll', update);
  }, [target, threshold]);

  if (!visible) return null;
  return (
    <Button
      type="button"
      variant="outline"
      size="icon"
      data-slot="back-to-top"
      aria-label={label}
      className={cn(
        'fixed right-4 bottom-[calc(env(safe-area-inset-bottom)+1rem)] z-[var(--z-sticky)] shadow-md',
        className,
      )}
      onClick={() => {
        const behavior = reducedMotion() ? 'auto' : 'smooth';
        if (target) target.scrollTo({ top: 0, behavior });
        else window.scrollTo({ top: 0, behavior });
        document.getElementById('main')?.focus({ preventScroll: true });
      }}
    >
      <BackToTopIcon aria-hidden />
    </Button>
  );
}

export { BackToTop };
