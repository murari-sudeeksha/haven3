import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { AUTH_CONFIG, type UserRole } from '../config/constants';
import { getEnv } from '../config/env';
import type {
  AccessTokenPayload,
  AuthTokenResult,
  RefreshTokenPayload
} from '../types/auth.types';
import { AppError } from './appError';

export function signAccessToken(userId: string, role: UserRole): string {
  const env = getEnv();
  const payload: AccessTokenPayload = {
    sub: userId,
    role,
    type: 'access'
  };
  return jwt.sign(payload, env.JWT_SECRET, {
    expiresIn: AUTH_CONFIG.ACCESS_TOKEN_TTL,
    algorithm: 'HS256'
  });
}

export function signRefreshToken(
  userId: string,
  role: UserRole
): { token: string; jti: string; expiresAt: Date } {
  const env = getEnv();
  const jti = crypto.randomUUID();
  const payload: RefreshTokenPayload = {
    sub: userId,
    role,
    jti,
    type: 'refresh'
  };
  const token = jwt.sign(payload, env.JWT_REFRESH_SECRET, {
    expiresIn: AUTH_CONFIG.REFRESH_TOKEN_TTL,
    algorithm: 'HS256'
  });
  const expiresAt = new Date(Date.now() + AUTH_CONFIG.REFRESH_TOKEN_TTL_MS);
  return { token, jti, expiresAt };
}

export function issueTokenPair(userId: string, role: UserRole): AuthTokenResult {
  const accessToken = signAccessToken(userId, role);
  const { token: refreshToken, jti: refreshTokenJti, expiresAt: refreshExpiresAt } =
    signRefreshToken(userId, role);

  return {
    accessToken,
    refreshToken,
    refreshTokenJti,
    refreshExpiresAt
  };
}

export function verifyAccessToken(token: string): AccessTokenPayload {
  const env = getEnv();
  try {
    const decoded = jwt.verify(token, env.JWT_SECRET, {
      algorithms: ['HS256']
    }) as Partial<AccessTokenPayload>;

    if (
      typeof decoded.sub !== 'string' ||
      typeof decoded.role !== 'string' ||
      decoded.type !== 'access'
    ) {
      throw AppError.unauthorized('Invalid access token');
    }

    return decoded as AccessTokenPayload;
  } catch (err) {
    if (err instanceof AppError) {
      throw err;
    }
    if (err instanceof jwt.TokenExpiredError) {
      throw AppError.unauthorized('Access token has expired');
    }
    throw AppError.unauthorized('Invalid access token');
  }
}

export function verifyRefreshToken(token: string): RefreshTokenPayload {
  const env = getEnv();
  try {
    const decoded = jwt.verify(token, env.JWT_REFRESH_SECRET, {
      algorithms: ['HS256']
    }) as Partial<RefreshTokenPayload>;

    if (
      typeof decoded.sub !== 'string' ||
      typeof decoded.role !== 'string' ||
      typeof decoded.jti !== 'string' ||
      decoded.type !== 'refresh'
    ) {
      throw AppError.unauthorized('Invalid refresh token');
    }

    return decoded as RefreshTokenPayload;
  } catch (err) {
    if (err instanceof AppError) {
      throw err;
    }
    if (err instanceof jwt.TokenExpiredError) {
      throw AppError.unauthorized('Refresh token has expired');
    }
    throw AppError.unauthorized('Invalid refresh token');
  }
}
