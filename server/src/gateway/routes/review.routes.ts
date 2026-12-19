import { Router } from 'express';
import { propertyService } from '../../application-services/propertyService';
import { asyncHandler } from '../../utils/asyncHandler';
import { sendSuccess } from '../../utils/response';
import { requireAuth } from '../middleware/authMiddleware';
import { requireBuyer } from '../middleware/roleGuard';
import { validateRequest } from '../middleware/validateRequest';
import { uuidParamSchema } from '../validators/property.validators';
import { updateReviewSchema } from '../validators/review.validators';

const router = Router();

router.use(requireAuth);

router.patch(
  '/:id',
  requireBuyer,
  validateRequest({ params: uuidParamSchema, body: updateReviewSchema }),
  asyncHandler(async (req, res) => {
    const review = await propertyService.updateOwnReview(
      req.user!.id,
      req.params.id,
      req.body
    );
    sendSuccess(res, 200, 'Review updated successfully', { review });
  })
);

router.delete(
  '/:id',
  requireBuyer,
  validateRequest({ params: uuidParamSchema }),
  asyncHandler(async (req, res) => {
    await propertyService.deleteOwnReview(req.user!.id, req.params.id);
    sendSuccess(res, 200, 'Review deleted successfully', {});
  })
);

router.post(
  '/:id/flag',
  validateRequest({ params: uuidParamSchema }),
  asyncHandler(async (req, res) => {
    const review = await propertyService.flagReview(req.params.id);
    sendSuccess(res, 200, 'Review flagged for moderation', { review });
  })
);

export default router;
