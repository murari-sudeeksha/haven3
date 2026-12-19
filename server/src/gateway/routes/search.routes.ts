import { Router } from 'express';
import { searchService } from '../../application-services/searchService';
import { asyncHandler } from '../../utils/asyncHandler';
import { sendSuccess } from '../../utils/response';
import { aiRateLimiter } from '../middleware/rateLimiters';
import { validateRequest } from '../middleware/validateRequest';
import { aiSearchBodySchema } from '../validators/ai.validators';

const router = Router();

router.post(
  '/ai',
  aiRateLimiter,
  validateRequest({ body: aiSearchBodySchema }),
  asyncHandler(async (req, res) => {
    const { query, page, limit } = req.body;
    const result = await searchService.aiSearch(query, { page, limit });
    sendSuccess(res, 200, 'AI property search completed', result);
  })
);

export default router;
