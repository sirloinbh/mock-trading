// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/session-timeout/
import { useCallback, useEffect, useRef, useState } from 'react';

// Warns before the session ends (#324). The app gives the moment the session ends (`expiresAt`); the hook says whether
// the session is `active`, in the `warning` window (the last `warnBeforeMs`), or `expired`, and how long is left.
// A later `expiresAt` (the app refreshed the session) moves it back to `active`, which is how the warning closes.
// Timers: one timeout up to the warning, then one per second until the end; none after it.

export type SessionStatus = 'active' | 'warning' | 'expired';

export const DEFAULT_WARN_BEFORE_MS = 2 * 60_000;

// setTimeout stores its delay in 32 bits; a longer wait is cut and checked again.
const MAX_DELAY_MS = 2 ** 30;

/** The moment as milliseconds since 1970, or null when there is none or it is not readable. */
export function toMilliseconds(value: Date | string | number | null | undefined): number | null {
  if (value === null || value === undefined) return null;
  const ms = value instanceof Date ? value.getTime() : new Date(value).getTime();
  return Number.isNaN(ms) ? null : ms;
}

export function sessionStatus(
  expiresAt: number | null,
  warnBeforeMs: number,
  now: number,
): SessionStatus {
  if (expiresAt === null) return 'active';
  const remaining = expiresAt - now;
  if (remaining <= 0) return 'expired';
  return remaining <= warnBeforeMs ? 'warning' : 'active';
}

/** `m:ss`, rounded up to the second: 65_000 ms is "1:05", 64_100 ms is also "1:05". */
export function formatCountdown(ms: number): string {
  const total = Math.ceil(Math.max(0, ms) / 1000);
  const minutes = Math.floor(total / 60);
  return `${minutes}:${String(total % 60).padStart(2, '0')}`;
}

export type SessionTimeoutOptions = {
  /** When the session ends. Nothing (null or undefined) means unknown: the hook stays `active`. */
  expiresAt: Date | string | number | null | undefined;
  /** How long before the end the warning starts. Default 2 minutes. */
  warnBeforeMs?: number | undefined;
  /** Asks the app to keep the session, for example a refresh request. The app then passes the new `expiresAt`. */
  onExtend?: (() => void | Promise<unknown>) | undefined;
  /** The clock, in milliseconds since 1970. Default `Date.now`; a story passes a fixed one to freeze the countdown. */
  now?: (() => number) | undefined;
};

export function useSessionTimeout({
  expiresAt,
  warnBeforeMs = DEFAULT_WARN_BEFORE_MS,
  onExtend,
  now: clock = Date.now,
}: SessionTimeoutOptions) {
  const expiry = toMilliseconds(expiresAt);
  const [now, setNow] = useState(() => clock());
  const status = sessionStatus(expiry, warnBeforeMs, now);

  // The clock is read again whenever the expiry moves, so a new `expiresAt` takes effect at once.
  useEffect(() => {
    setNow(clock());
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the clock is read again when the expiry moves, not when its identity changes.
  }, [expiry, warnBeforeMs]);

  useEffect(() => {
    if (expiry === null || status === 'expired') return;
    const wait = status === 'active' ? expiry - warnBeforeMs - now : 1000 - (now % 1000);
    const id = setTimeout(() => setNow(clock()), Math.min(Math.max(wait, 0), MAX_DELAY_MS));
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- same: `clock` is read inside the timeout.
  }, [expiry, warnBeforeMs, status, now]);

  const [extending, setExtending] = useState(false);
  const [failed, setFailed] = useState(false);
  const busy = useRef(false);
  const extend = useCallback(async () => {
    if (busy.current || !onExtend) return;
    busy.current = true;
    setExtending(true);
    setFailed(false);
    try {
      await onExtend();
    } catch (error) {
      console.error('useSessionTimeout: onExtend failed', error);
      setFailed(true);
    } finally {
      busy.current = false;
      setExtending(false);
    }
  }, [onExtend]);

  const remainingMs = expiry === null ? null : Math.max(0, expiry - now);
  return { status, remainingMs, extend, extending, failed };
}
