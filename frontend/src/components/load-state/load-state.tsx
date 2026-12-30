// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/load-state/
import { type ReactNode, useLayoutEffect, useRef } from 'react';

import { useActivity } from '../../lib/activity';
import { cn } from '../../lib/utils';
import { AlertBanner } from '../ui/alert-banner';
import { Button } from '../ui/button';
import { SkeletonCard, SkeletonList } from '../ui/skeleton';
import { Spinner } from '../ui/spinner';
import { useDelayed } from './use-delayed';

// The loading and failure states of a page or a block (#9), so every app loads and fails the same way
// (docs/guidelines.md, "Loading" and "Empty and error"): a Skeleton of the real shape while the first load runs, and a
// named failure message with a retry that keeps keyboard focus.

type LoadingShape = 'rows' | 'card' | 'cards';

/**
 * A named region that shows a Skeleton in the shape of the real content. It is `aria-busy` and announces its `label`
 * ("Loading entries") politely; the placeholder shapes are hidden from screen readers.
 */
function LoadingRegion({
  label,
  shape = 'rows',
  rows = 3,
  className,
}: {
  /** What is loading, for example "Loading entries". */
  label: string;
  shape?: LoadingShape | undefined;
  /** Number of rows (shape "rows") or cards (shape "cards"). */
  rows?: number | undefined;
  className?: string | undefined;
}) {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label={label}
      data-slot="loading-region"
      className={className}
    >
      {shape === 'rows' && <SkeletonList rows={rows} />}
      {shape === 'card' && <SkeletonCard />}
      {shape === 'cards' && (
        <div className="flex flex-col gap-4">
          {Array.from({ length: rows }, (_, i) => (
            <SkeletonCard key={i} />
          ))}
        </div>
      )}
    </div>
  );
}

const FOCUS_REGION =
  '[role="region"][aria-label], [role="region"][aria-labelledby], section[aria-label], section[aria-labelledby], [data-focus-region]';

/**
 * "Try again". While the retry runs (`pending`) it shows a Spinner and stays focusable (`aria-disabled`, not
 * `disabled`), so keyboard focus is not lost. When the button leaves the page while it has focus (the failure message
 * is replaced by the loaded content), focus moves to the nearest named region around it, then to `<main>`.
 */
function RetryButton({
  onRetry,
  pending = false,
  children = 'Try again',
  pendingLabel = 'Trying again',
  className,
}: {
  onRetry: () => void;
  pending?: boolean | undefined;
  /** The button's text. */
  children?: ReactNode | undefined;
  /** Announced with the spinner while the retry runs. */
  pendingLabel?: string | undefined;
  className?: string | undefined;
}) {
  const ref = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    const button = ref.current;
    if (!button) return;
    return () => {
      if (document.activeElement !== button) return;
      const target =
        button.parentElement?.closest<HTMLElement>(FOCUS_REGION) ??
        document.querySelector<HTMLElement>('main');
      if (!target) return;
      if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
      target.focus();
    };
  }, []);
  return (
    <Button
      ref={ref}
      type="button"
      variant="outline"
      aria-disabled={pending || undefined}
      className={className}
      onClick={() => {
        if (!pending) onRetry();
      }}
    >
      {pending && <Spinner size="sm" label={pendingLabel} />}
      {/* React inserts the spinner before this element: page translation replaces bare text, so the text cannot be the anchor (#339). */}
      <span hidden />
      {children}
    </Button>
  );
}

/** A failed load: what failed, then a retry. `message` should say what could not be loaded and why when known. */
function LoadFailed({
  message,
  onRetry,
  pending,
  retryLabel,
  pendingLabel,
  className,
}: {
  message: ReactNode;
  /** Leave out when retrying cannot help; the message is then shown alone. */
  onRetry?: (() => void) | undefined;
  pending?: boolean | undefined;
  retryLabel?: ReactNode | undefined;
  /** Announced while the retry runs. */
  pendingLabel?: string | undefined;
  className?: string | undefined;
}) {
  return (
    <AlertBanner
      data-slot="load-failed"
      className={cn(className)}
      action={
        onRetry && (
          <RetryButton onRetry={onRetry} pending={pending} pendingLabel={pendingLabel}>
            {retryLabel}
          </RetryButton>
        )
      }
    >
      {message}
    </AlertBanner>
  );
}

const SLOT: Record<'sm' | 'md' | 'lg', string> = { sm: 'size-4', md: 'size-6', lg: 'size-8' };

/**
 * A spinner for a short wait that shows only when the wait lasts (default 300 ms) and then stays at least 500 ms, so a quick answer shows nothing
 * and a slow one does not blink. The space is reserved, so the page does not jump when it appears. Use a skeleton for a first page load.
 */
function DelayedSpinner({
  active,
  label = 'Loading',
  size = 'md',
  delayMs,
  minMs,
  className,
}: {
  active: boolean;
  /** Announced to screen readers when the spinner appears. */
  label?: string | undefined;
  size?: 'sm' | 'md' | 'lg' | undefined;
  delayMs?: number | undefined;
  minMs?: number | undefined;
  className?: string | undefined;
}) {
  const visible = useDelayed(active, { delayMs, minMs });
  return (
    <span data-slot="delayed-spinner" className={cn('inline-flex shrink-0', SLOT[size], className)}>
      {visible && <Spinner size={size} label={label} />}
    </span>
  );
}

/**
 * The app-wide loading sign (#313): a small `DelayedSpinner` while any request through `lib/api` or any work passed to
 * `trackActivity` runs. It shows only for a wait over 300 ms and then stays at least 500 ms. `AppShell` puts it in the top bar,
 * so an app needs no code for it.
 */
function ActivityIndicator({
  label = 'Loading',
  className,
}: {
  label?: string | undefined;
  className?: string | undefined;
}) {
  const active = useActivity();
  return (
    <DelayedSpinner
      active={active}
      size="sm"
      label={label}
      className={cn('text-muted-foreground', className)}
    />
  );
}

export { ActivityIndicator, DelayedSpinner, LoadFailed, LoadingRegion, RetryButton };
