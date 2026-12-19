import { Router } from 'express';
import { inquiryChatService } from '../../application-services/inquiryChatService';
import { propertyService } from '../../application-services/propertyService';
import type { InquiryStatus, ListingStatus } from '../../config/constants';
import { asyncHandler } from '../../utils/asyncHandler';
import { sendSuccess } from '../../utils/response';
import { requireAuth } from '../middleware/authMiddleware';
import { requireSeller } from '../middleware/roleGuard';
import { validateRequest } from '../middleware/validateRequest';
import { listInquiriesQuerySchema } from '../validators/inquiry.validators';
import { listingsQuerySchema } from '../validators/listing.validators';
import { sellerPropertiesQuerySchema, uuidParamSchema } from '../validators/property.validators';
import { sellerReviewsQuerySchema } from '../validators/review.validators';
import profileRoutes from './profile.routes';

const router = Router();

router.use(requireAuth, requireSeller);

router.use('/profile', profileRoutes);

router.get(
  '/properties',
  validateRequest({ query: sellerPropertiesQuerySchema }),
  asyncHandler(async (req, res) => {
    const page = Number(req.query.page ?? 1);
    const limit = Number(req.query.limit ?? 20);
    const listingStatus = req.query.listingStatus as ListingStatus | undefined;
    const result = await propertyService.getSellerProperties(req.user!.id, {
      listingStatus,
      page,
      limit
    });
    sendSuccess(res, 200, 'Seller properties retrieved successfully', result);
  })
);

router.get(
  '/properties/:id',
  validateRequest({ params: uuidParamSchema }),
  asyncHandler(async (req, res) => {
    const result = await propertyService.getSellerPropertyById(req.user!.id, req.params.id);
    sendSuccess(res, 200, 'Property details retrieved successfully', result);
  })
);

router.get(
  '/listings',
  validateRequest({ query: listingsQuerySchema }),
  asyncHandler(async (req, res) => {
    const page = Number(req.query.page ?? 1);
    const limit = Number(req.query.limit ?? 20);
    const status = req.query.status as ListingStatus | undefined;
    const result = await propertyService.listSellerListings(req.user!.id, {
      status,
      page,
      limit
    });
    sendSuccess(res, 200, 'Seller listings retrieved successfully', result);
  })
);

const dashboardHandler = asyncHandler(async (req, res) => {
  const stats = await propertyService.getSellerDashboard(req.user!.id);
  sendSuccess(res, 200, 'Seller dashboard statistics retrieved successfully', stats);
});

router.get('/dashboard', dashboardHandler);
router.get('/analytics', dashboardHandler);

router.get(
  '/inquiries',
  validateRequest({ query: listInquiriesQuerySchema }),
  asyncHandler(async (req, res) => {
    const page = Number(req.query.page ?? 1);
    const limit = Number(req.query.limit ?? 20);
    const status = req.query.status as InquiryStatus | undefined;
    const result = await inquiryChatService.listSellerInquiries(req.user!.id, {
      status,
      page,
      limit
    });
    sendSuccess(res, 200, 'Seller inquiries retrieved successfully', result);
  })
);

router.get(
  '/reviews',
  validateRequest({ query: sellerReviewsQuerySchema }),
  asyncHandler(async (req, res) => {
    const page = Number(req.query.page ?? 1);
    const limit = Number(req.query.limit ?? 20);
    const propertyId = req.query.propertyId as string | undefined;
    const result = await propertyService.listSellerReviews(req.user!.id, {
      propertyId,
      page,
      limit
    });
    sendSuccess(res, 200, 'Seller property reviews retrieved successfully', result);
  })
);

export default router;
