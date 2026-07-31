import type { NextFunction, Request, Response } from 'express';
import type { ZodType } from 'zod';

import { ApiError } from '../lib/errors';

type Source = 'body' | 'query' | 'params';

interface Schemas {
  body?: ZodType;
  query?: ZodType;
  params?: ZodType;
}

function flatten(issues: { path: PropertyKey[]; message: string }[]) {
  return issues.map((issue) => ({
    field: issue.path.map(String).join('.') || '(root)',
    message: issue.message,
  }));
}

/**
 * Validates and *replaces* the request parts with the parsed output, so handlers
 * downstream get coerced values (numbers, dates, defaults) rather than raw
 * strings. Returns a single 422 listing every offending field at once.
 */
export function validate(schemas: Schemas) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const errors: { field: string; message: string }[] = [];

    for (const source of ['body', 'query', 'params'] as Source[]) {
      const schema = schemas[source];
      if (!schema) continue;

      const result = schema.safeParse(req[source]);
      if (result.success) {
        // req.query/params are getter-only in Express 5, so assign via defineProperty.
        Object.defineProperty(req, source, {
          value: result.data,
          writable: true,
          configurable: true,
          enumerable: true,
        });
      } else {
        errors.push(...flatten(result.error.issues));
      }
    }

    if (errors.length > 0) {
      next(new ApiError(422, 'VALIDATION_ERROR', 'Request validation failed', errors));
      return;
    }
    next();
  };
}
