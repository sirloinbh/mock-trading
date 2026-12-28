// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/
// Stops Web Push to this device before a sign-out (#1832), so notification text does not keep arriving on a shared or
// lost device. Every app with the sign-in gets this file, also one without Web Push, so it uses browser APIs only:
// without a subscription it does nothing. The route is backend/src/standard/web-push.ts.

/** The sign-out goes on after this long, whatever the server or the browser does. */
export const PUSH_SIGN_OUT_TIMEOUT_MS = 2000;

async function dropSubscription(): Promise<void> {
  if (!('serviceWorker' in navigator)) return;
  const registration = await navigator.serviceWorker.getRegistration();
  const subscription = await registration?.pushManager?.getSubscription();
  if (!subscription) return;
  // Both at once: if the server cannot be reached, the device is still unsubscribed, and the next send deletes the row.
  await Promise.allSettled([
    fetch('/api/push/subscription', {
      method: 'DELETE',
      credentials: 'same-origin',
      keepalive: true,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ endpoint: subscription.endpoint }),
    }),
    subscription.unsubscribe(),
  ]);
}

/** Never rejects and never takes longer than `timeoutMs`. */
export async function stopPushBeforeSignOut(timeoutMs = PUSH_SIGN_OUT_TIMEOUT_MS): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<void>((resolve) => {
    timer = setTimeout(resolve, timeoutMs);
  });
  try {
    await Promise.race([dropSubscription().catch(() => undefined), late]);
  } finally {
    clearTimeout(timer);
  }
}
