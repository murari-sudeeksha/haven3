import type { NextFunction, Request, Response } from 'express';
import { ZodError, type AnyZodObject, type ZodTypeAny } from 'zod';
import type { ApiErrorDetail } from '../../types/api.types';
import { AppError } from '../../utils/appError';

interface ValidationSchemas {
  body?: ZodTypeAny;
  query?: AnyZodObject | ZodTypeAny;
  params?: AnyZodObject | ZodTypeAny;
}

function formatZodIssues(err: ZodError): ApiErrorDetail[] {
  return err.issues.map((issue) => ({
    field: issue.path.join('.') || undefined,
    message: issue.message
  }));
}

export function validateRequest(schemas: ValidationSchemas) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const errors: ApiErrorDetail[] = [];

    if (schemas.params) {
      const result = schemas.params.safeParse(req.params);
      if (!result.success) {
        errors.push(...formatZodIssues(result.error));
      } else {
        req.params = result.data;
      }
    }

    if (schemas.query) {
      const result = schemas.query.safeParse(req.query);
      if (!result.success) {
        errors.push(...formatZodIssues(result.error));
      } else {
        req.query = result.data;
      }
    }

    if (schemas.body) {
      const result = schemas.body.safeParse(req.body);
      if (!result.success) {
        errors.push(...formatZodIssues(result.error));
      } else {
        req.body = result.data;
      }
    }

    if (errors.length > 0) {
      next(AppError.badRequest('Validation failed', errors));
      return;
    }

    next();
  };
}
