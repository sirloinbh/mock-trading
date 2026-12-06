// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/error-screens/
import type { ReactNode } from 'react';

import { ErrorIcon, LockedIcon, NotFoundIcon, OfflineIcon } from '../../lib/icons';
import { RetryButton } from '../load-state/load-state';
import { Button } from '../ui/button';
import { EmptyState } from '../ui/empty-state';

// The screens for a failure that replaces the content (UI Pattern Atlas: Error State, Offline State, 404 Page, Permission Denied, #141). Each names
// what happened and offers one next step; none carries explanatory text (docs/guidelines.md, "Screen text rule"). A notice that sits next to
// working content is an `AlertBanner`, and a failed load inside a block is `LoadFailed`; these screens are for when there is nothing else to show.

type Common = { headingLevel?: 'h2' | 'h3' | 'h4'; className?: string };

/**
 * Something failed and the content could not be shown. Announced at once (`role="alert"`). The retry keeps keyboard focus while it runs
 * (`RetryButton`); leave `onRetry` out when trying again cannot help.
 */
function ErrorState({
  title = 'Something went wrong',
  onRetry,
  pending,
  retryLabel,
  ...common
}: Common & {
  /** Say what failed: "Entries could not be loaded". */
  title?: string | undefined;
  onRetry?: (() => void) | undefined;
  pending?: boolean | undefined;
  retryLabel?: ReactNode | undefined;
}) {
  return (
    <EmptyState
      data-pattern="error-state"
      role="alert"
      icon={<ErrorIcon />}
      title={title}
      action={
        onRetry && (
          <RetryButton onRetry={onRetry} pending={pending}>
            {retryLabel}
          </RetryButton>
        )
      }
      {...common}
    />
  );
}

/** There is no connection. Announced politely (`role="status"`) because it can come and go. The retry checks the connection again. */
function OfflineState({
  title = 'You are offline',
  onRetry,
  pending,
  retryLabel,
  ...common
}: Common & {
  title?: string | undefined;
  onRetry?: (() => void) | undefined;
  pending?: boolean | undefined;
  retryLabel?: ReactNode | undefined;
}) {
  return (
    <EmptyState
      data-pattern="offline-state"
      role="status"
      icon={<OfflineIcon />}
      title={title}
      action={
        onRetry && (
          <RetryButton onRetry={onRetry} pending={pending}>
            {retryLabel}
          </RetryButton>
        )
      }
      {...common}
    />
  );
}

/** The address leads nowhere. Offers the way home: a link (`homeHref`) or a button (`onGoHome`). */
function NotFoundPage({
  title = 'Page not found',
  homeHref,
  onGoHome,
  homeLabel = 'Go to home',
  ...common
}: Common & {
  title?: string | undefined;
  /** Where "home" is, for an app with plain links. */
  homeHref?: string | undefined;
  /** For an app with a router: navigate home. Ignored when `homeHref` is set. */
  onGoHome?: (() => void) | undefined;
  homeLabel?: ReactNode | undefined;
}) {
  const action = homeHref ? (
    <Button asChild variant="outline">
      <a href={homeHref}>{homeLabel}</a>
    </Button>
  ) : onGoHome ? (
    <Button type="button" variant="outline" onClick={onGoHome}>
      {homeLabel}
    </Button>
  ) : undefined;
  return (
    <EmptyState
      data-pattern="not-found-page"
      role="status"
      icon={<NotFoundIcon />}
      title={title}
      action={action}
      {...common}
    />
  );
}

/**
 * The person is signed in but may not see this. Offers one way out: go back (`onBack`), or any other `action`, for example a sign-in with
 * another account. Not for a sign-in wall; signed-out people go to the sign-in screen.
 */
function PermissionDenied({
  title = 'You do not have access',
  onBack,
  backLabel = 'Go back',
  action,
  ...common
}: Common & {
  title?: string | undefined;
  onBack?: (() => void) | undefined;
  backLabel?: ReactNode | undefined;
  /** Replaces the back button. */
  action?: ReactNode | undefined;
}) {
  return (
    <EmptyState
      data-pattern="permission-denied"
      role="status"
      icon={<LockedIcon />}
      title={title}
      action={
        action ??
        (onBack && (
          <Button type="button" variant="outline" onClick={onBack}>
            {backLabel}
          </Button>
        ))
      }
      {...common}
    />
  );
}

export { ErrorState, NotFoundPage, OfflineState, PermissionDenied };
