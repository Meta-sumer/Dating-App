import type { NextFunction, Request, Response } from 'express';

import { env } from '../env';
import { ApiError } from '../lib/errors';
import { logger } from '../lib/logger';

export function notFoundHandler(req: Request, _res: Response, next: NextFunction): void {
  next(ApiError.notFound(`No route for ${req.method} ${req.path}`, 'ROUTE_NOT_FOUND'));
}

/** Prisma surfaces its own error codes; map the ones a client can act on. */
function fromPrisma(err: { code?: string; meta?: unknown }): ApiError | null {
  switch (err.code) {
    case 'P2002':
      return ApiError.conflict('That value is already taken', 'DUPLICATE');
    case 'P2003':
      return ApiError.badRequest('Referenced record does not exist', 'FK_VIOLATION');
    case 'P2025':
      return ApiError.notFound('Record not found');
    default:
      return null;
  }
}

export function errorHandler(
  err: unknown,
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  if (res.headersSent) {
    next(err);
    return;
  }

  let apiError: ApiError;

  if (err instanceof ApiError) {
    apiError = err;
  } else {
    const mapped =
      err && typeof err === 'object' && 'code' in err ? fromPrisma(err as { code?: string }) : null;

    if (mapped) {
      apiError = mapped;
    } else {
      logger.error({ err, path: req.path, method: req.method }, 'Unhandled error');
      apiError = new ApiError(500, 'INTERNAL_ERROR', 'Something went wrong');
    }
  }

  if (apiError.status >= 500) {
    logger.error({ err, path: req.path }, apiError.message);
  }

  res.status(apiError.status).json({
    error: {
      code: apiError.code,
      message: apiError.message,
      ...(apiError.details ? { details: apiError.details } : {}),
      // Stacks are useful on a laptop and a liability in production.
      ...(env.isProd || !(err instanceof Error) ? {} : { stack: err.stack }),
    },
  });
}
