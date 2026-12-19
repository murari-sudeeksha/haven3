import { Router } from 'express';
import { propertyService } from '../../application-services/propertyService';
import { asyncHandler } from '../../utils/asyncHandler';
import { sendSuccess } from '../../utils/response';
import { requireAuth } from '../middleware/authMiddleware';
import { requireRole } from '../middleware/roleGuard';
import { validateRequest } from '../middleware/validateRequest';
import { uuidParamSchema } from '../validators/property.validators';

const router = Router();

router.delete(
  '/:id',
  requireAuth,
  requireRole('SELLER', 'ADMIN'),
  validateRequest({ params: uuidParamSchema }),
  asyncHandler(async (req, res) => {
    await propertyService.deleteMedia(req.params.id, {
      id: req.user!.id,
      role: req.user!.role
    });
    sendSuccess(res, 200, 'Media item deleted successfully', {});
  })
);

export default router;
