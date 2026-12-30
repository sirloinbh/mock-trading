// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/error-screens/
import { Component, type ErrorInfo, type ReactNode, useEffect, useRef } from 'react';

import {
  ErrorIcon,
  LockedIcon,
  NotFoundIcon,
  OfflineIcon,
  ServerErrorIcon,
  SignInIcon,
} from '../../lib/icons';
import { useOnline } from '../../lib/use-online';
import { RetryButton } from '../load-state/load-state';
import { Button } from '../ui/button';
import { EmptyState } from '../ui/empty-state';
import { errorSituation } from './error-situation';

// The screens for a failure that replaces the content (UI Pattern Atlas: Error State, Offline State, 404 Page, Permission Denied, #141). Each names
// what happened and offers one next step; none carries explanatory text (docs/guidelines.md, "Screen text rule"). A notice that sits next to
// working content is an `AlertBanner`, and a failed load inside a block is `LoadFailed`; these screens are for when there is nothing else to show.

type Common = { headingLevel?: 'h2' | 'h3' | 'h4'; className?: string | undefined };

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

/**
 * The session ended (a request answered 401). Offers sign-in: a link (`signInHref`), a handler (`onSignIn`), or by default a reload, which
 * sends the person through the app's sign-in gate.
 */
function SessionExpired({
  title = 'Your session has ended',
  signInHref,
  onSignIn,
  signInLabel = 'Sign in again',
  ...common
}: Common & {
  title?: string | undefined;
  signInHref?: string | undefined;
  /** Ignored when `signInHref` is set. Default: reload the page. */
  onSignIn?: (() => void) | undefined;
  signInLabel?: ReactNode | undefined;
}) {
  const action = signInHref ? (
    <Button asChild variant="outline">
      <a href={signInHref}>{signInLabel}</a>
    </Button>
  ) : (
    <Button type="button" variant="outline" onClick={onSignIn ?? (() => window.location.reload())}>
      {signInLabel}
    </Button>
  );
  return (
    <EmptyState
      data-pattern="session-expired"
      role="status"
      icon={<SignInIcon />}
      title={title}
      action={action}
      {...common}
    />
  );
}

/** The server failed or did not answer in time (5xx, timeout, or unreachable while the device is online). Announced at once. */
function ServerError({
  title = 'The server is not available',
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
      data-pattern="server-error"
      role="alert"
      icon={<ServerErrorIcon />}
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

/**
 * The failure screen for a failed request or any thrown value, picked by `errorSituation`. `title` names what failed for the general error
 * ("Entries could not be loaded"); the other situations keep their own titles. While offline it retries by itself once the connection is back.
 */
function RequestErrorScreen({
  error,
  title,
  onRetry,
  pending,
  homeHref,
  onGoHome,
  onBack,
  signInHref,
  onSignIn,
  ...common
}: Common & {
  error: unknown;
  /** The general error's title. */
  title?: string | undefined;
  /** Retry for the general, server and offline screens. */
  onRetry?: (() => void) | undefined;
  pending?: boolean | undefined;
  homeHref?: string | undefined;
  onGoHome?: (() => void) | undefined;
  onBack?: (() => void) | undefined;
  signInHref?: string | undefined;
  onSignIn?: (() => void) | undefined;
}) {
  const online = useOnline();
  const situation = errorSituation(error, online);
  const wasOffline = useRef(!online);
  useEffect(() => {
    if (online && wasOffline.current) onRetry?.();
    wasOffline.current = !online;
  }, [online, onRetry]);
  switch (situation) {
    case 'offline':
      return <OfflineState onRetry={onRetry} pending={pending} {...common} />;
    case 'not-found':
      return <NotFoundPage homeHref={homeHref} onGoHome={onGoHome} {...common} />;
    case 'no-access':
      return <PermissionDenied onBack={onBack} {...common} />;
    case 'signed-out':
      return <SessionExpired signInHref={signInHref} onSignIn={onSignIn} {...common} />;
    case 'server':
      return <ServerError onRetry={onRetry} pending={pending} {...common} />;
    default:
      return <ErrorState title={title} onRetry={onRetry} pending={pending} {...common} />;
  }
}

/**
 * Catches an error thrown while a page renders (or a lazy page that fails to load) and shows the general error screen with "Reload page",
 * instead of a blank app. A new `resetKey` (the path) clears it, so moving to another page tries again. `AppShell` wraps its content in it.
 */
class AppErrorBoundary extends Component<
  {
    children: ReactNode;
    /** When this changes, the boundary renders its children again. */
    resetKey?: unknown;
    /** Report the error, for example to the server log. */
    onError?: ((error: unknown, info: ErrorInfo) => void) | undefined;
    className?: string | undefined;
  },
  { failed: boolean }
> {
  override state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override componentDidCatch(error: unknown, info: ErrorInfo) {
    this.props.onError?.(error, info);
  }

  override componentDidUpdate(previous: { resetKey?: unknown }) {
    if (this.state.failed && previous.resetKey !== this.props.resetKey)
      this.setState({ failed: false });
  }

  override render() {
    if (!this.state.failed) return this.props.children;
    return (
      <ErrorState
        data-slot="app-error-boundary"
        className={this.props.className}
        onRetry={() => window.location.reload()}
        retryLabel="Reload page"
      />
    );
  }
}

export {
  AppErrorBoundary,
  ErrorState,
  NotFoundPage,
  OfflineState,
  PermissionDenied,
  RequestErrorScreen,
  ServerError,
  SessionExpired,
};
