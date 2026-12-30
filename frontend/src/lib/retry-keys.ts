// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/lib/
// One `Idempotency-Key` per user action (#80). Sending the same request again after it got no answer keeps its key, so
// the server can tell a retry from a new action and answers it without adding the entry twice. A different request, or
// one the server answered, gets a new key. Send the key as the `Idempotency-Key` request header.

/**
 * A random v4 UUID. `crypto.randomUUID` exists only on a secure page (https or localhost), so on a phone that opens a
 * local http server it falls back to `crypto.getRandomValues`, which works everywhere.
 */
export function newIdempotencyKey(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = ((bytes[6] ?? 0) & 15) | 64;
  bytes[8] = ((bytes[8] ?? 0) & 63) | 128;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/**
 * Keeps one key per request until the server answers it. `keyFor(request)` gives the same key while `request` (any string that
 * identifies the action, such as the path and body) has no answer; call `answered(request)` when the server answered, success or
 * refusal. Requests that overlap keep their own keys (#365). `answered()` without a request forgets every key, which is only
 * right when one request runs at a time.
 */
export function createRetryKeys(newKey: () => string = newIdempotencyKey) {
  const keys = new Map<string, string>();
  return {
    keyFor(request: string) {
      const key = keys.get(request) ?? newKey();
      keys.set(request, key);
      return key;
    },
    /** The server answered this request: sending it again is a new action. */
    answered(request?: string) {
      if (request === undefined) keys.clear();
      else keys.delete(request);
    },
  };
}
