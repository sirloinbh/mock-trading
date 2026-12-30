// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/lib/
import { useSyncExternalStore } from 'react';

// Work in flight across the app (#313): every request through `lib/api` and any other async work an app hands to
// `trackActivity`. The top bar of `AppShell` shows a spinner while the count is above zero, so a wait shows without
// per-screen code. Polling and other silent requests pass `background: true` to `requestJson` and stay out.

let count = 0;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

/** Counts one piece of work as started. Call the returned function once when it ends; later calls do nothing. */
export function beginActivity(): () => void {
  count += 1;
  emit();
  let ended = false;
  return () => {
    if (ended) return;
    ended = true;
    count -= 1;
    emit();
  };
}

/** Counts async work that is not a request (reading a file, a long local task) while it runs, and passes its result through. */
export async function trackActivity<T>(work: Promise<T> | (() => Promise<T> | T)): Promise<T> {
  const end = beginActivity();
  try {
    return await (typeof work === 'function' ? work() : work);
  } finally {
    end();
  }
}

/** How many pieces of work are running now. */
export function activityCount(): number {
  return count;
}

export function subscribeActivity(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const busyNow = () => count > 0;

/** True while any request or tracked work runs. */
export function useActivity(): boolean {
  return useSyncExternalStore(subscribeActivity, busyNow, () => false);
}
