import type { Response } from 'express';
import type { ApiErrorDetail, ApiErrorResponse, ApiSuccessResponse } from '../types/api.types';

export function sendSuccess<T>(
  res: Response,
  statusCode: number,
  message: string,
  data: T
): Response<ApiSuccessResponse<T>> {
  return res.status(statusCode).json({
    success: true,
    message,
    data
  });
}

export function sendError(
  res: Response,
  statusCode: number,
  message: string,
  errors: ApiErrorDetail[] = []
): Response<ApiErrorResponse> {
  return res.status(statusCode).json({
    success: false,
    message,
    errors
  });
}
