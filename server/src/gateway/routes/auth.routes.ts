import { Router, type Response } from 'express';
import { authService } from '../../application-services/authService';
import { AUTH_CONFIG } from '../../config/constants';
import { getEnv } from '../../config/env';
import { asyncHandler } from '../../utils/asyncHandler';
import { sendSuccess } from '../../utils/response';
import { requireAuth } from '../middleware/authMiddleware';
import { authRateLimiter } from '../middleware/rateLimiters';
import { validateRequest } from '../middleware/validateRequest';
import {
  changePasswordSchema,
  loginSchema,
  refreshSchema,
  registerSchema
} from '../validators/auth.validators';

const router = Router();

function setRefreshCookie(res: Response, refreshToken: string): void {
  const env = getEnv();
  res.cookie(AUTH_CONFIG.REFRESH_COOKIE_NAME, refreshToken, {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: AUTH_CONFIG.REFRESH_TOKEN_TTL_MS,
    path: '/api/auth'
  });
}

function clearRefreshCookie(res: Response): void {
  const env = getEnv();
  res.clearCookie(AUTH_CONFIG.REFRESH_COOKIE_NAME, {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/api/auth'
  });
}

function readRefreshToken(reqBody: unknown, cookies: Record<string, string | undefined>): string | undefined {
  const cookieToken = cookies?.[AUTH_CONFIG.REFRESH_COOKIE_NAME];
  if (typeof cookieToken === 'string' && cookieToken.length > 0) {
    return cookieToken;
  }
  const body = reqBody as { refreshToken?: string } | undefined;
  return body?.refreshToken;
}

router.post(
  '/register',
  authRateLimiter,
  validateRequest({ body: registerSchema }),
  asyncHandler(async (req, res) => {
    const { user, tokens } = await authService.register(req.body);
    setRefreshCookie(res, tokens.refreshToken);

    sendSuccess(res, 201, 'Registration successful', {
      user,
      accessToken: tokens.accessToken
    });
  })
);

router.post(
  '/login',
  authRateLimiter,
  validateRequest({ body: loginSchema }),
  asyncHandler(async (req, res) => {
    const { email, password } = req.body;
    const { user, tokens } = await authService.login(email, password);
    setRefreshCookie(res, tokens.refreshToken);

    sendSuccess(res, 200, 'Login successful', {
      user,
      accessToken: tokens.accessToken
    });
  })
);

router.post(
  '/refresh',
  validateRequest({ body: refreshSchema }),
  asyncHandler(async (req, res) => {
    const token = readRefreshToken(req.body, req.cookies);
    const { user, tokens } = await authService.refresh(token);
    setRefreshCookie(res, tokens.refreshToken);

    sendSuccess(res, 200, 'Token refreshed successfully', {
      user,
      accessToken: tokens.accessToken
    });
  })
);

router.post(
  '/logout',
  asyncHandler(async (req, res) => {
    const token = readRefreshToken(req.body, req.cookies);
    await authService.logout(token);
    clearRefreshCookie(res);

    sendSuccess(res, 200, 'Logged out successfully', {});
  })
);

router.get(
  '/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    const user = await authService.getCurrentUser(req.user!.id);
    sendSuccess(res, 200, 'Authenticated user retrieved successfully', { user });
  })
);

router.put(
  '/change-password',
  requireAuth,
  validateRequest({ body: changePasswordSchema }),
  asyncHandler(async (req, res) => {
    const { currentPassword, newPassword } = req.body;
    await authService.changePassword(req.user!.id, currentPassword, newPassword);
    clearRefreshCookie(res);

    sendSuccess(res, 200, 'Password changed successfully. Please sign in again.', {});
  })
);

export default router;
