import { Router } from 'express';
import { assistantService } from '../../application-services/assistantService';
import { asyncHandler } from '../../utils/asyncHandler';
import { sendSuccess } from '../../utils/response';
import { optionalAuth } from '../middleware/authMiddleware';
import { aiRateLimiter } from '../middleware/rateLimiters';
import { validateRequest } from '../middleware/validateRequest';
import { assistantChatBodySchema } from '../validators/ai.validators';

const router = Router();

router.post(
  '/chat',
  aiRateLimiter,
  optionalAuth,
  validateRequest({ body: assistantChatBodySchema }),
  asyncHandler(async (req, res) => {
    const { message, history } = req.body;
    const result = await assistantService.chat(message, history);
    sendSuccess(res, 200, 'Assistant response generated', result);
  })
);

export default router;
