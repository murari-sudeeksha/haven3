import { Router } from 'express';
import { userService } from '../../application-services/userService';
import { asyncHandler } from '../../utils/asyncHandler';
import { sendSuccess } from '../../utils/response';
import { requireAuth } from '../middleware/authMiddleware';
import { requireBuyer } from '../middleware/roleGuard';
import { validateRequest } from '../middleware/validateRequest';
import { addFavoriteSchema } from '../validators/favorite.validators';
import { paginationQuerySchema, propertyIdParamSchema } from '../validators/property.validators';

const router = Router();

router.use(requireAuth, requireBuyer);

router.get(
  '/',
  validateRequest({ query: paginationQuerySchema }),
  asyncHandler(async (req, res) => {
    const page = Number(req.query.page ?? 1);
    const limit = Number(req.query.limit ?? 20);
    const result = await userService.listFavorites(req.user!.id, { page, limit });
    sendSuccess(res, 200, 'Favorites retrieved successfully', result);
  })
);

router.post(
  '/',
  validateRequest({ body: addFavoriteSchema }),
  asyncHandler(async (req, res) => {
    const favorite = await userService.addFavorite(req.user!.id, req.body.propertyId);
    sendSuccess(res, 201, 'Property added to favorites', { favorite });
  })
);

router.delete(
  '/:propertyId',
  validateRequest({ params: propertyIdParamSchema }),
  asyncHandler(async (req, res) => {
    await userService.removeFavorite(req.user!.id, req.params.propertyId);
    sendSuccess(res, 200, 'Property removed from favorites', {});
  })
);

export default router;
