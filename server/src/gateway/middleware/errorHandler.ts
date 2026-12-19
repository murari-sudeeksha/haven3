import type { NextFunction, Request, Response } from 'express';
import multer from 'multer';
import { getEnv } from '../../config/env';
import type { ApiErrorDetail } from '../../types/api.types';
import { AppError } from '../../utils/appError';
import { logger } from '../../utils/logger';
import { sendError } from '../../utils/response';

interface PgError extends Error {
  code?: string;
  detail?: string;
  constraint?: string;
}

export function notFoundHandler(req: Request, res: Response): void {
  sendError(res, 404, `Route not found: ${req.method} ${req.originalUrl}`, []);
}

export function globalErrorHandler(
  err: Error,
  req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof AppError) {
    sendError(res, err.statusCode, err.message, err.errors);
    return;
  }

  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      sendError(res, 413, 'Uploaded file exceeds the allowed size limit', []);
      return;
    }
    sendError(res, 400, err.message, []);
    return;
  }

  if (err.message === 'Origin not allowed by CORS policy') {
    sendError(res, 403, 'CORS origin not allowed', []);
    return;
  }

  const syntaxErr = err as SyntaxError & { status?: number; body?: unknown };
  if (syntaxErr instanceof SyntaxError && syntaxErr.status === 400 && 'body' in syntaxErr) {
    sendError(res, 400, 'Malformed JSON payload', []);
    return;
  }

  // Translate common PostgreSQL error codes without exposing raw SQL or schema internals.
  const pgErr = err as PgError;
  if (pgErr.code === '23505') {
    sendError(res, 409, 'A record with this unique value already exists', []);
    return;
  }
  if (pgErr.code === '22P02') {
    sendError(res, 400, 'Invalid identifier or parameter format', []);
    return;
  }
  if (pgErr.code === '23503') {
    sendError(res, 400, 'Referenced record does not exist', []);
    return;
  }
  if (pgErr.code === '23514') {
    sendError(res, 400, 'Provided value violates a data constraint', []);
    return;
  }

  logger.error('Unhandled server error', {
    requestId: req.requestId,
    method: req.method,
    path: req.originalUrl,
    error: err
  });

  const env = getEnv();
  const details: ApiErrorDetail[] =
    env.NODE_ENV === 'development' ? [{ message: err.message }] : [];
  sendError(res, 500, 'Internal server error', details);
}
