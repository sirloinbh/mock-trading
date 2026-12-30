// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/session-timeout/
import { SessionExpired } from '../error-screens/error-screens';
import { Button } from '../ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../ui/dialog';
import { Spinner } from '../ui/spinner';
import {
  formatCountdown,
  type SessionTimeoutOptions,
  useSessionTimeout,
} from './use-session-timeout';

// "Your session ends in 2 minutes" with "Stay signed in" (#324), so a half-filled form is not lost. Mount it once near
// the app root, with the session end time the shared sign-in gives. It shows nothing until the warning time, then a
// dialog with a live countdown; at the end it gives way to the SessionExpired screen. The dialog closes itself when
// `expiresAt` moves later (the app refreshed the session after `onExtend`). Escape does not close it: the person
// either stays signed in or signs out. "Stay signed in" is first in the tab order, so it has focus when the dialog
// opens; the footer classes put it on top on a phone and on the right from 640px.

// What a screen reader hears: it changes once a minute, not every second.
function spokenRemaining(ms: number): string {
  const minutes = Math.ceil(ms / 60_000);
  return minutes <= 1 ? 'less than a minute' : `${minutes} minutes`;
}

function SessionTimeoutWarning({
  onSignOut,
  signInHref,
  onSignIn,
  ...options
}: SessionTimeoutOptions & {
  /** "Sign out". The button is hidden when this is not given. */
  onSignOut?: (() => void) | undefined;
  /** For the SessionExpired screen shown at the end. */
  signInHref?: string | undefined;
  onSignIn?: (() => void) | undefined;
}) {
  const { status, remainingMs, extend, extending, failed } = useSessionTimeout(options);

  if (status === 'expired') return <SessionExpired signInHref={signInHref} onSignIn={onSignIn} />;
  if (status !== 'warning' || remainingMs === null) return null;

  return (
    <Dialog open onOpenChange={() => undefined}>
      <DialogContent
        showCloseButton={false}
        data-pattern="session-timeout"
        onEscapeKeyDown={(event) => event.preventDefault()}
        onInteractOutside={(event) => event.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle>Your session is about to end</DialogTitle>
          <DialogDescription>
            Stay signed in to keep working. Anything you have not saved is lost when it ends.
          </DialogDescription>
        </DialogHeader>
        <p className="text-title tabular-nums" aria-hidden>
          {formatCountdown(remainingMs)}
        </p>
        <p role="status" className="sr-only">
          Your session ends in {spokenRemaining(remainingMs)}.
        </p>
        {failed ? (
          <p role="alert" className="text-body-sm text-destructive">
            Could not extend the session. Try again.
          </p>
        ) : null}
        <DialogFooter className="flex-col sm:flex-row-reverse sm:justify-start">
          <Button
            aria-disabled={extending || undefined}
            aria-busy={extending || undefined}
            onClick={() => void extend()}
          >
            {extending ? <Spinner size="sm" label="Working" /> : null}
            {/* The label has its own element: page translation replaces bare text and React cannot insert before it (#339). */}
            <span>Stay signed in</span>
          </Button>
          {onSignOut ? (
            <Button variant="outline" onClick={onSignOut}>
              Sign out
            </Button>
          ) : null}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export { SessionTimeoutWarning };
