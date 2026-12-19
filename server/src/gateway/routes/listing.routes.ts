import { Router } from 'express';
import { propertyService } from '../../application-services/propertyService';
import type { ListingStatus } from '../../config/constants';
import { asyncHandler } from '../../utils/asyncHandler';
import { sendSuccess } from '../../utils/response';
import { requireAuth } from '../middleware/authMiddleware';
import { requireRole, requireSeller } from '../middleware/roleGuard';
import { validateRequest } from '../middleware/validateRequest';
import { flagListingSchema, listingsQuerySchema } from '../validators/listing.validators';
import { uuidParamSchema } from '../validators/property.validators';

const router = Router();

router.use(requireAuth);

// List seller's own listings with optional status filter
router.get(
  '/',
  requireSeller,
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
    sendSuccess(res, 200, 'Listings retrieved successfully', result);
  })
);

// View single listing details (owner or ADMIN)
router.get(
  '/:id',
  requireRole('SELLER', 'ADMIN'),
  validateRequest({ params: uuidParamSchema }),
  asyncHandler(async (req, res) => {
    const listing = await propertyService.getListingDetails(req.params.id, {
      id: req.user!.id,
      role: req.user!.role
    });
    sendSuccess(res, 200, 'Listing details retrieved successfully', { listing });
  })
);

// Publish own listing (requires >= 1 IMAGE)
router.patch(
  '/:id/publish',
  requireSeller,
  validateRequest({ params: uuidParamSchema }),
  asyncHandler(async (req, res) => {
    const listing = await propertyService.publishListing(req.user!.id, req.params.id);
    sendSuccess(res, 200, 'Listing published successfully', { listing });
  })
);

// Unpublish own listing
router.patch(
  '/:id/unpublish',
  requireSeller,
  validateRequest({ params: uuidParamSchema }),
  asyncHandler(async (req, res) => {
    const listing = await propertyService.unpublishListing(req.user!.id, req.params.id);
    sendSuccess(res, 200, 'Listing unpublished successfully', { listing });
  })
);

// Flag a listing for admin moderation
router.post(
  '/:id/flag',
  validateRequest({ params: uuidParamSchema, body: flagListingSchema }),
  asyncHandler(async (req, res) => {
    const listing = await propertyService.flagListing(req.params.id);
    sendSuccess(res, 200, 'Listing flagged for moderation', { listing });
  })
);

export default router;
