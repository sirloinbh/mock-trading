import type { NextFunction, Request, Response } from 'express';

import { parseId } from '../standard/http.js';

/**
 * `app.param('accountId', readAccountId)`: the account id of every `/accounts/:accountId/...` route is parsed once
 * (a bad id is a 400 before anything else) and handlers read `res.locals.accountId`. Whether the account exists is
 * `requireAccount` in the service that needs it, after the request is validated: an invalid request stays a 400
 * without a database read.
 */
export function readAccountId(_req: Request, res: Response, next: NextFunction, value: string) {
  res.locals['accountId'] = parseId(value, 'mock account');
  next();
}
