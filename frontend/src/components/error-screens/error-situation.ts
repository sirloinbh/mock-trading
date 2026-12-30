// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/error-screens/
import { RequestError } from '../../lib/api';
import { isOnline } from '../../lib/use-online';

// Which failure screen fits an error (#312). Kept apart from the screens so the component file only exports components.

export type ErrorSituation =
  'offline' | 'not-found' | 'no-access' | 'signed-out' | 'server' | 'error';

/**
 * Which failure screen fits a thrown value. A `RequestError` from `lib/api` is read by its status and kind; anything else is the general
 * error. When the device is offline every failure is `offline`; an unreachable server while online is `server`.
 */
export function errorSituation(error: unknown, online: boolean = isOnline()): ErrorSituation {
  if (!online) return 'offline';
  if (!(error instanceof RequestError)) return 'error';
  if (error.kind === 'network' || error.kind === 'timeout') return 'server';
  if (error.status === 404) return 'not-found';
  if (error.status === 403) return 'no-access';
  if (error.status === 401) return 'signed-out';
  if (error.status !== undefined && error.status >= 500) return 'server';
  return 'error';
}
