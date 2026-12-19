import rateLimit from 'express-rate-limit';
import { RATE_LIMIT_CONFIG } from '../../config/constants';
import { sendError } from '../../utils/response';

function createRateLimiter(windowMs: number, max: number, message: string) {
  return rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_req, res) => {
      sendError(res, 429, message, []);
    }
  });
}

export const generalRateLimiter = createRateLimiter(
  RATE_LIMIT_CONFIG.GENERAL_WINDOW_MS,
  RATE_LIMIT_CONFIG.GENERAL_MAX,
  'Too many requests. Please try again later.'
);

export const authRateLimiter = createRateLimiter(
  RATE_LIMIT_CONFIG.AUTH_WINDOW_MS,
  RATE_LIMIT_CONFIG.AUTH_MAX,
  'Too many authentication attempts. Please wait and try again.'
);

export const aiRateLimiter = createRateLimiter(
  RATE_LIMIT_CONFIG.AI_WINDOW_MS,
  RATE_LIMIT_CONFIG.AI_MAX,
  'Too many AI requests. Please slow down and try again shortly.'
);
