// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/
import { consentUrl, createUseUser, signInUrl, signOutUrl, type User } from '@sirloinbh/auth-client';
import type * as React from 'react';
import { createContext, useContext, useEffect, useLayoutEffect, useState } from 'react';

import { authOrigin } from './auth-origin';
import { AccountMenu } from './components/account-menu/account-menu';
import { Button } from './components/ui/button';
import { Spinner } from './components/ui/spinner';
import { onUnauthorized } from './lib/api';
import { ROOT_DOMAIN } from './lib/auth-config';
import { stopPushBeforeSignOut } from './push-sign-out';
import { browserStorage, clearRedirectMark, createUnauthorizedHandler } from './session-watch';

// The shared sign-in (sirloinbh/shared-auth, ADR-0015, #550, #551). The API answers 401
// without a session; the screen sends a signed-out visitor to auth.<domain> and back.
const useUser = createUseUser({ useState, useEffect });
const SignedInUser = createContext<User | null>(null);

/** Shows children only to a signed-in visitor; without an auth origin it shows them as before. */
export function SignInGate({ children }: { children: React.ReactNode }) {
  const origin = authOrigin(window.location, ROOT_DOMAIN);
  return origin ? <Gate origin={origin}>{children}</Gate> : children;
}

function Gate({ origin, children }: { origin: string; children: React.ReactNode }) {
  const state = useUser();
  useEffect(() => {
    if (state.status === 'signed-out')
      window.location.assign(signInUrl(origin, window.location.href));
    // A new user, or one the policy changed for, accepts the terms on auth.<domain> first (#1593).
    if (state.status === 'consent-required')
      window.location.assign(consentUrl(origin, window.location.href));
  }, [origin, state.status]);
  // #596, #669: a 401 from the app's API means the session ended; back to sign-in once. A layout effect runs
  // before the children's first effects, so even their first requests are watched. If sign-in keeps sending the
  // visitor back to a 401 (a redirect loop), the gate shows an error with a retry button instead.
  const [loop, setLoop] = useState(false);
  useLayoutEffect(() => {
    if (state.status !== 'signed-in') return;
    return onUnauthorized(
      createUnauthorizedHandler({
        storage: browserStorage(),
        redirect: () => window.location.assign(signInUrl(origin, window.location.href)),
        onLoop: () => setLoop(true),
      }),
    );
  }, [origin, state.status]);
  const failed = loop || state.status === 'error';
  const privateApp = state.status === 'owner-only';
  if (state.status === 'signed-in' && !loop)
    return <SignedInUser.Provider value={state.user}>{children}</SignedInUser.Provider>;
  // The text here is English in every app, also in one whose page language is Korean (#1804).
  return (
    <main lang="en" className="grid min-h-dvh place-items-center bg-background p-6 text-body-sm text-muted-foreground">
      {privateApp ? (
        <p role="alert">This app is private. It is not open to other accounts yet.</p>
      ) : failed ? (
        <div role="alert" className="flex flex-col items-center gap-3">
          <p>{loop ? 'Signing in did not finish.' : 'Could not check your sign-in.'}</p>
          <Button
            variant="outline"
            onClick={() => {
              clearRedirectMark(browserStorage());
              window.location.reload();
            }}
          >
            Try again
          </Button>
        </div>
      ) : (
        // The shared Spinner beside the status line while the session is checked (workout-memo#317).
        <div aria-busy="true" aria-label="Sign-in check" className="flex items-center gap-2">
          <Spinner size="sm" aria-hidden />
          <p role="status">Checking your sign-in…</p>
        </div>
      )}
    </main>
  );
}

/** The account center of the auth service; it sends the browser back to returnTo from its "back to the app" link. */
function accountUrl(authOrigin: string, returnTo: string) {
  return `${authOrigin.replace(/\/+$/, '')}/account?returnTo=${encodeURIComponent(returnTo)}`;
}

/**
 * The account menu for the top bar (ADR-0033 section 2, #1597): an avatar button that opens the name, email and plan,
 * a "My account" link to the account center and "Sign out". Nothing when there is no sign-in.
 */
export function AccountActions() {
  const user = useContext(SignedInUser);
  const origin = authOrigin(window.location, ROOT_DOMAIN);
  if (!user || !origin) return null;
  const plan = user.plan ? user.plan.charAt(0).toUpperCase() + user.plan.slice(1) : undefined;
  return (
    <AccountMenu
      name={user.name ?? ''}
      email={user.email ?? ''}
      plan={plan}
      image={user.image ?? undefined}
      accountHref={accountUrl(origin, window.location.href)}
      onSignOut={() =>
        void stopPushBeforeSignOut().then(() =>
          window.location.assign(signOutUrl(origin, window.location.origin)),
        )
      }
    />
  );
}
