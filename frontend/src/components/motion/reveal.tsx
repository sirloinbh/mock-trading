// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/motion/
import * as React from 'react';

import { cn } from '../../lib/utils';

// Entering motion on the shared tokens (--duration-*, --ease-*, --stagger-step, --slide-distance). The classes come from
// tw-animate-css. Under prefers-reduced-motion the tokens turn the durations to 0ms and `motion-reduce:animate-none` removes
// the animation, so content simply appears. The content is in the page from the first frame: only its look changes, so screen
// readers and keyboard order are not affected.
type Variant = 'fade' | 'slide-up' | 'slide-down' | 'slide-start' | 'slide-end' | 'pop';

const VARIANT: Record<Variant, string> = {
  fade: 'fade-in',
  'slide-up': 'fade-in slide-in-from-bottom-2',
  'slide-down': 'fade-in slide-in-from-top-2',
  'slide-start': 'fade-in slide-in-from-left-2',
  'slide-end': 'fade-in slide-in-from-right-2',
  pop: 'fade-in zoom-in-95 ease-[var(--ease-spring)]',
};

/** Longest delay a staggered item can wait, so a long list does not make the last row appear late. */
const MAX_STAGGER_ITEMS = 8;

function revealClass(variant: Variant): string {
  const ease = variant === 'pop' ? '' : 'ease-[var(--ease-out)]';
  return cn(
    'animate-in fill-mode-backwards duration-[var(--duration-normal)] motion-reduce:animate-none',
    ease,
    VARIANT[variant],
  );
}

// `delay` is a number of stagger steps (0 for none); it is written as an animation delay on the element.
function Reveal({
  variant = 'fade',
  delay = 0,
  className,
  style,
  ...props
}: React.ComponentProps<'div'> & { variant?: Variant; delay?: number }) {
  return (
    <div
      data-slot="reveal"
      data-variant={variant}
      className={cn(revealClass(variant), className)}
      style={{
        animationDelay: delay > 0 ? `calc(var(--stagger-step) * ${delay})` : undefined,
        ...style,
      }}
      {...props}
    />
  );
}

// Each child enters one stagger step after the one before it (the first eight; later ones enter with the eighth). `as` picks the
// list tag: with `ul` or `ol` every child is wrapped in an `li`, otherwise in a `div`.
function Stagger({
  as = 'div',
  variant = 'slide-up',
  className,
  children,
  ...props
}: Omit<React.ComponentProps<'div'>, 'ref'> & { as?: 'div' | 'ul' | 'ol'; variant?: Variant }) {
  const Root = as;
  const Item = as === 'div' ? 'div' : 'li';
  const items = React.Children.toArray(children);
  return (
    <Root data-slot="stagger" className={className} {...(props as object)}>
      {items.map((child, index) => (
        <Item
          key={React.isValidElement(child) && child.key !== null ? child.key : index}
          data-slot="stagger-item"
          className={revealClass(variant)}
          style={{
            animationDelay: `calc(var(--stagger-step) * ${Math.min(index, MAX_STAGGER_ITEMS)})`,
          }}
        >
          {child}
        </Item>
      ))}
    </Root>
  );
}

// A new `routeKey` mounts the content again, so it enters with the fade and a small slide. Only the entering side is animated:
// the old screen is gone at once, which keeps navigation fast and needs no library.
function PageTransition({
  routeKey,
  variant = 'slide-up',
  className,
  ...props
}: React.ComponentProps<'div'> & { routeKey: string; variant?: Variant }) {
  return (
    <div
      key={routeKey}
      data-slot="page-transition"
      data-route={routeKey}
      className={cn(revealClass(variant), className)}
      {...props}
    />
  );
}

export { PageTransition, Reveal, Stagger };
export type { Variant as RevealVariant };
