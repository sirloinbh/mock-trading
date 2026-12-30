// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/lib/
// JSON requests to the app's own API (#310). The server answers errors as `{ error: '<message>' }`
// (backend/src/standard/http.ts), so a failed request rejects with that message.

import { beginActivity } from './activity';

export type RequestErrorKind = 'network' | 'timeout' | 'abort' | 'http' | 'body';

/** One invalid field of a 400 validation answer: its path in the input (`items.0.name`) and the message. */
export type FieldError = { path: string; message: string };

/**
 * A failed request. `status` is the HTTP status (undefined when the server could not be reached).
 * `kind` tells the failure apart: `network` (unreachable), `timeout`, `abort` (the caller's signal),
 * `http` (non-2xx answer) and `body` (a 2xx answer whose body is not JSON). `fields` holds the per-field
 * messages of a 400 validation answer (empty otherwise), so a form can place each error by its path.
 */
export class RequestError extends Error {
  readonly status: number | undefined;
  readonly kind: RequestErrorKind;
  readonly fields: readonly FieldError[];

  constructor(
    message: string,
    status?: number,
    kind: RequestErrorKind = 'http',
    fields: readonly FieldError[] = [],
  ) {
    super(message);
    this.name = 'RequestError';
    this.status = status;
    this.kind = kind;
    this.fields = fields;
  }
}

const DEFAULT_TIMEOUT_MS = 30_000;
// The limit covers sending the body, and a photo or backup on a slow phone connection takes minutes (#380).
const UPLOAD_TIMEOUT_MS = 10 * 60_000;

// The `fields` of an error body, keeping only well-formed entries (an older server sends none).
function fieldErrors(data: unknown): FieldError[] {
  const fields = (data as { fields?: unknown } | null)?.fields;
  if (!Array.isArray(fields)) return [];
  return fields.flatMap((item: unknown) => {
    const { path, message } = (item ?? {}) as { path?: unknown; message?: unknown };
    return typeof path === 'string' && typeof message === 'string' ? [{ path, message }] : [];
  });
}

export type RequestOptions = {
  method?: string | undefined;
  headers?: Record<string, string> | undefined;
  /** Aborting rejects with a RequestError of kind `abort`. */
  signal?: AbortSignal | undefined;
  /** Milliseconds before the request is cancelled (kind `timeout`). Default 30 s, 10 minutes for `requestForm`; 0 disables it. */
  timeoutMs?: number | undefined;
  /** Leave the request out of the app's loading indicator (polling, prefetching). Default false (#313). */
  background?: boolean | undefined;
};

export type JsonRequestOptions = RequestOptions & {
  body?: unknown;
};

let unauthorizedHandler: (() => void) | undefined;

/**
 * Registers the one function called whenever a request answers 401 (#669): the sign-in gate uses it to send
 * a visitor whose session ended to sign-in. The request still rejects with its RequestError. Returns a
 * function that removes the handler again. requestJson, requestForm and the AI clients report here; other code
 * that calls `fetch` directly calls `reportUnauthorized` itself.
 */
export function onUnauthorized(handler: () => void): () => void {
  unauthorizedHandler = handler;
  return () => {
    if (unauthorizedHandler === handler) unauthorizedHandler = undefined;
  };
}

/**
 * Tells the sign-in gate that a request answered 401. For code that calls `fetch` directly (#387):
 * `if (response.status === 401) reportUnauthorized();`
 */
export function reportUnauthorized(): void {
  unauthorizedHandler?.();
}

async function send<T>(
  path: string,
  init: {
    method: string;
    headers?: Record<string, string> | undefined;
    body?: BodyInit | undefined;
  },
  options: RequestOptions,
): Promise<T> {
  const controller = new AbortController();
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  let timedOut = false;
  const timer =
    timeoutMs > 0
      ? setTimeout(() => {
          timedOut = true;
          controller.abort();
        }, timeoutMs)
      : undefined;
  const onAbort = () => controller.abort();
  if (options.signal?.aborted) controller.abort();
  else options.signal?.addEventListener('abort', onAbort, { once: true });
  // Counted until it settles, so the top bar shows a spinner for a slow request (#313).
  const endActivity = options.background ? undefined : beginActivity();

  try {
    let response: Response;
    try {
      // Keys without a value are left out: under exactOptionalPropertyTypes RequestInit does not accept an explicit undefined.
      const request: RequestInit = { method: init.method, signal: controller.signal };
      if (init.headers !== undefined) request.headers = init.headers;
      if (init.body !== undefined) request.body = init.body;
      response = await fetch(path, request);
    } catch {
      if (timedOut) throw new RequestError('The request timed out', undefined, 'timeout');
      if (controller.signal.aborted) {
        throw new RequestError('The request was cancelled', undefined, 'abort');
      }
      throw new RequestError('Cannot reach the server', undefined, 'network');
    }
    if (response.status === 401) reportUnauthorized();
    if (response.status === 204) return undefined as T;
    let data: unknown;
    let readable = true;
    try {
      data = await response.json();
    } catch {
      if (timedOut) throw new RequestError('The request timed out', undefined, 'timeout');
      if (controller.signal.aborted) {
        throw new RequestError('The request was cancelled', undefined, 'abort');
      }
      readable = false;
    }
    if (!response.ok) {
      const message = readable ? (data as { error?: unknown } | null)?.error : undefined;
      throw new RequestError(
        typeof message === 'string' && message ? message : 'Could not process the request',
        response.status,
        'http',
        readable ? fieldErrors(data) : [],
      );
    }
    if (!readable) {
      throw new RequestError('The server sent an unreadable answer', response.status, 'body');
    }
    return data as T;
  } finally {
    endActivity?.();
    if (timer !== undefined) clearTimeout(timer);
    options.signal?.removeEventListener('abort', onAbort);
  }
}

/**
 * Resolves with the JSON body (undefined for 204 No Content) or rejects with a RequestError carrying the
 * server's message, so callers can tell "already gone" (404) from other failures. A 2xx answer whose
 * body is empty or not JSON rejects too (kind `body`) instead of resolving with a value of the wrong shape.
 */
export function requestJson<T>(path: string, init: JsonRequestOptions = {}): Promise<T> {
  const hasBody = init.body !== undefined;
  return send<T>(
    path,
    {
      method: init.method ?? 'GET',
      headers: hasBody ? { 'content-type': 'application/json', ...init.headers } : init.headers,
      body: hasBody ? JSON.stringify(init.body) : undefined,
    },
    init,
  );
}

/** Multipart upload. The browser sets the content type (with the boundary), so none is set here. */
export function requestForm<T>(
  path: string,
  form: FormData,
  init: RequestOptions = {},
): Promise<T> {
  return send<T>(
    path,
    { method: init.method ?? 'POST', headers: init.headers, body: form },
    { ...init, timeoutMs: init.timeoutMs ?? UPLOAD_TIMEOUT_MS },
  );
}
