import { Router } from 'express';
import { inquiryChatService } from '../../application-services/inquiryChatService';
import { userService } from '../../application-services/userService';
import type { InquiryStatus } from '../../config/constants';
import { asyncHandler } from '../../utils/asyncHandler';
import { sendSuccess } from '../../utils/response';
import { requireAuth } from '../middleware/authMiddleware';
import { requireBuyer } from '../middleware/roleGuard';
import { validateRequest } from '../middleware/validateRequest';
import { listInquiriesQuerySchema } from '../validators/inquiry.validators';
import { paginationQuerySchema } from '../validators/property.validators';
import profileRoutes from './profile.routes';

const router = Router();

router.use(requireAuth, requireBuyer);

router.use('/profile', profileRoutes);

router.get(
  '/dashboard',
  asyncHandler(async (req, res) => {
    const stats = await userService.getBuyerDashboard(req.user!.id);
    sendSuccess(res, 200, 'Buyer dashboard statistics retrieved successfully', stats);
  })
);

router.get(
  '/favorites',
  validateRequest({ query: paginationQuerySchema }),
  asyncHandler(async (req, res) => {
    const page = Number(req.query.page ?? 1);
    const limit = Number(req.query.limit ?? 20);
    const result = await userService.listFavorites(req.user!.id, { page, limit });
    sendSuccess(res, 200, 'Favorites retrieved successfully', result);
  })
);

router.get(
  '/inquiries',
  validateRequest({ query: listInquiriesQuerySchema }),
  asyncHandler(async (req, res) => {
    const page = Number(req.query.page ?? 1);
    const limit = Number(req.query.limit ?? 20);
    const status = req.query.status as InquiryStatus | undefined;
    const result = await inquiryChatService.listBuyerInquiries(req.user!.id, {
      status,
      page,
      limit
    });
    sendSuccess(res, 200, 'Buyer inquiries retrieved successfully', result);
  })
);

export default router;
