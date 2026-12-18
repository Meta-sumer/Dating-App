import type { NextFunction, Request, Response } from 'express';

import { ApiError } from '../lib/errors';
import { verifyAdminToken } from '../lib/jwt';
import { prisma } from '../lib/prisma';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      adminId?: string;
      adminRole?: 'MODERATOR' | 'ADMIN';
    }
  }
}

/**
 * Gate for every `/api/admin/*` route.
 *
 * Deliberately separate from `requireAuth` rather than a role check layered on
 * top of it: an app token has type `access` and is rejected outright here, so a
 * stolen phone session can never reach the console.
 *
 * The row is re-read on every request rather than trusted from the token. A
 * deactivated admin has to lose access immediately, not whenever their 30-minute
 * token happens to expire.
 */
export async function requireAdmin(req: Request, _res: Response, next: NextFunction): Promise<void> {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    next(ApiError.unauthorized('Missing admin token', 'ADMIN_TOKEN_MISSING'));
    return;
  }

  try {
    const { sub } = verifyAdminToken(header.slice('Bearer '.length).trim());

    const admin = await prisma.adminUser.findUnique({
      where: { id: sub },
      select: { id: true, role: true, isActive: true },
    });

    if (!admin?.isActive) {
      next(ApiError.unauthorized('Admin account is not active', 'ADMIN_INACTIVE'));
      return;
    }

    req.adminId = admin.id;
    req.adminRole = admin.role;
    next();
  } catch (err) {
    next(err);
  }
}

/** Narrows req.adminId for handlers mounted behind requireAdmin. */
export function currentAdminId(req: Request): string {
  if (!req.adminId) throw ApiError.unauthorized();
  return req.adminId;
}

/** Catalogue edits and admin management are ADMIN-only; the queue is not. */
export function requireFullAdmin(req: Request, _res: Response, next: NextFunction): void {
  if (req.adminRole !== 'ADMIN') {
    next(ApiError.forbidden('This needs a full admin', 'ADMIN_ROLE_REQUIRED'));
    return;
  }
  next();
}
