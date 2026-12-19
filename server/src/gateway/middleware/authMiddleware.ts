import type { NextFunction, Request, Response } from 'express';
import { userManagement } from '../../business-services/userManagement';
import { AppError } from '../../utils/appError';
import { verifyAccessToken } from '../../utils/jwt';

function extractBearerToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  return token.length > 0 ? token : null;
}

export async function requireAuth(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    const token = extractBearerToken(req);
    if (!token) {
      throw AppError.unauthorized('Missing or invalid Authorization header');
    }

    const payload = verifyAccessToken(token);
    const user = await userManagement.getActiveUserById(payload.sub);

    req.user = {
      id: user.id,
      role: user.role,
      email: user.email,
      name: user.name,
      status: user.status
    };
    next();
  } catch (err) {
    next(err);
  }
}

export async function optionalAuth(req: Request, _res: Response, next: NextFunction): Promise<void> {
  const token = extractBearerToken(req);
  if (!token) {
    next();
    return;
  }

  try {
    const payload = verifyAccessToken(token);
    const user = await userManagement.getActiveUserById(payload.sub);
    req.user = {
      id: user.id,
      role: user.role,
      email: user.email,
      name: user.name,
      status: user.status
    };
  } catch {
    // Optional auth proceeds unauthenticated on invalid tokens.
  }
  next();
}
