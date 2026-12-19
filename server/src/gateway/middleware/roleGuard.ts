import type { NextFunction, Request, Response } from 'express';
import type { UserRole } from '../../config/constants';
import { AppError } from '../../utils/appError';

export function requireRole(...allowedRoles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(AppError.unauthorized('Authentication required'));
      return;
    }

    if (!allowedRoles.includes(req.user.role)) {
      next(AppError.forbidden('You do not have permission to access this resource'));
      return;
    }

    next();
  };
}

export const requireBuyer = requireRole('BUYER');
export const requireSeller = requireRole('SELLER');
export const requireAdmin = requireRole('ADMIN');
