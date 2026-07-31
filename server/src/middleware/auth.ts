import type { NextFunction, Request, Response } from 'express';

import { ApiError } from '../lib/errors';
import { verifyAccessToken } from '../lib/jwt';

function extractBearer(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) return null;
  const token = header.slice('Bearer '.length).trim();
  return token.length > 0 ? token : null;
}

/** Rejects the request unless a valid, unexpired access token is present. */
export function requireAuth(req: Request, _res: Response, next: NextFunction): void {
  const token = extractBearer(req);
  if (!token) {
    next(ApiError.unauthorized('Missing bearer token', 'TOKEN_MISSING'));
    return;
  }

  try {
    req.userId = verifyAccessToken(token).sub;
    next();
  } catch (err) {
    next(err);
  }
}

/** Attaches req.userId when a token is present, but never rejects. */
export function optionalAuth(req: Request, _res: Response, next: NextFunction): void {
  const token = extractBearer(req);
  if (token) {
    try {
      req.userId = verifyAccessToken(token).sub;
    } catch {
      // An invalid token on an optional route is treated as anonymous.
    }
  }
  next();
}

/**
 * Narrows req.userId for handlers mounted behind requireAuth. Throwing here
 * rather than using `!` means a routing mistake surfaces as a clear 401 instead
 * of a confusing crash deep inside a query.
 */
export function currentUserId(req: Request): string {
  if (!req.userId) throw ApiError.unauthorized();
  return req.userId;
}
