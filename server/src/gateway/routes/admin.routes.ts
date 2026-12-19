import { Router } from 'express';
import { adminService } from '../../application-services/adminService';
import type {
  ListingStatus,
  ReviewStatus,
  UserRole,
  UserStatus
} from '../../config/constants';
import { asyncHandler } from '../../utils/asyncHandler';
import { sendSuccess } from '../../utils/response';
import { requireAuth } from '../middleware/authMiddleware';
import { requireAdmin } from '../middleware/roleGuard';
import { validateRequest } from '../middleware/validateRequest';
import {
  adminListingsQuerySchema,
  adminReportsQuerySchema,
  adminReviewsQuerySchema,
  adminUpdateListingStatusSchema,
  adminUpdateReviewStatusSchema,
  adminUpdateUserRoleSchema,
  adminUpdateUserStatusSchema,
  adminUsersQuerySchema
} from '../validators/admin.validators';
import { paginationQuerySchema, uuidParamSchema } from '../validators/property.validators';
import profileRoutes from './profile.routes';

const router = Router();

// Every admin route requires authentication + ADMIN role.
router.use(requireAuth, requireAdmin);

router.use('/profile', profileRoutes);

// Dashboard overview & analytics reports
const overviewHandler = asyncHandler(async (_req, res) => {
  const overview = await adminService.getDashboardOverview();
  sendSuccess(res, 200, 'Admin dashboard overview retrieved successfully', overview);
});

router.get('/dashboard', overviewHandler);
router.get('/analytics/overview', overviewHandler);

router.get(
  '/analytics/reports',
  validateRequest({ query: adminReportsQuerySchema }),
  asyncHandler(async (req, res) => {
    const days = Number(req.query.days ?? 30);
    const reports = await adminService.getReports(days);
    sendSuccess(res, 200, 'Admin analytics report retrieved successfully', reports);
  })
);

// User management
router.get(
  '/users',
  validateRequest({ query: adminUsersQuerySchema }),
  asyncHandler(async (req, res) => {
    const result = await adminService.listUsers({
      search: req.query.search as string | undefined,
      role: req.query.role as UserRole | undefined,
      status: req.query.status as UserStatus | undefined,
      page: Number(req.query.page ?? 1),
      limit: Number(req.query.limit ?? 20)
    });
    sendSuccess(res, 200, 'Users retrieved successfully', result);
  })
);

router.get(
  '/users/:id',
  validateRequest({ params: uuidParamSchema }),
  asyncHandler(async (req, res) => {
    const user = await adminService.getUserById(req.params.id);
    sendSuccess(res, 200, 'User retrieved successfully', { user });
  })
);

router.patch(
  '/users/:id/status',
  validateRequest({ params: uuidParamSchema, body: adminUpdateUserStatusSchema }),
  asyncHandler(async (req, res) => {
    const user = await adminService.setUserStatus(req.user!.id, req.params.id, req.body.status);
    sendSuccess(res, 200, `User status updated to ${user.status}`, { user });
  })
);

router.patch(
  '/users/:id/role',
  validateRequest({ params: uuidParamSchema, body: adminUpdateUserRoleSchema }),
  asyncHandler(async (req, res) => {
    const user = await adminService.setUserRole(req.user!.id, req.params.id, req.body.role);
    sendSuccess(res, 200, `User role updated to ${user.role}`, { user });
  })
);

router.delete(
  '/users/:id',
  validateRequest({ params: uuidParamSchema }),
  asyncHandler(async (req, res) => {
    await adminService.deleteUser(req.user!.id, req.params.id);
    sendSuccess(res, 200, 'User deleted successfully', {});
  })
);

// Property & listing management
const listListingsHandler = asyncHandler(async (req, res) => {
  const result = await adminService.listListings({
    status: req.query.status as ListingStatus | undefined,
    search: req.query.search as string | undefined,
    page: Number(req.query.page ?? 1),
    limit: Number(req.query.limit ?? 20)
  });
  sendSuccess(res, 200, 'Listings retrieved successfully', result);
});

router.get('/properties', validateRequest({ query: adminListingsQuerySchema }), listListingsHandler);
router.get('/listings', validateRequest({ query: adminListingsQuerySchema }), listListingsHandler);

router.get(
  '/listings/:id',
  validateRequest({ params: uuidParamSchema }),
  asyncHandler(async (req, res) => {
    const listing = await adminService.getListingDetails(req.params.id);
    sendSuccess(res, 200, 'Listing details retrieved successfully', { listing });
  })
);

router.patch(
  '/listings/:id/unpublish',
  validateRequest({ params: uuidParamSchema }),
  asyncHandler(async (req, res) => {
    const listing = await adminService.forceUnpublishListing(req.params.id);
    sendSuccess(res, 200, 'Listing unpublished by admin', { listing });
  })
);

router.patch(
  '/listings/:id/status',
  validateRequest({ params: uuidParamSchema, body: adminUpdateListingStatusSchema }),
  asyncHandler(async (req, res) => {
    const listing = await adminService.setListingStatus(req.params.id, req.body.status);
    sendSuccess(res, 200, `Listing status updated to ${listing.status}`, { listing });
  })
);

router.delete(
  '/properties/:id',
  validateRequest({ params: uuidParamSchema }),
  asyncHandler(async (req, res) => {
    await adminService.deleteProperty(req.params.id);
    sendSuccess(res, 200, 'Property removed successfully', {});
  })
);

// Content moderation queue
router.get(
  '/moderation/listings',
  validateRequest({ query: paginationQuerySchema }),
  asyncHandler(async (req, res) => {
    const result = await adminService.listFlaggedListings({
      page: Number(req.query.page ?? 1),
      limit: Number(req.query.limit ?? 20)
    });
    sendSuccess(res, 200, 'Flagged listings retrieved successfully', result);
  })
);

router.patch(
  '/moderation/listings/:id/approve',
  validateRequest({ params: uuidParamSchema }),
  asyncHandler(async (req, res) => {
    const listing = await adminService.approveFlaggedListing(req.params.id);
    sendSuccess(res, 200, 'Flagged listing approved and published', { listing });
  })
);

router.get(
  '/moderation/reviews',
  validateRequest({ query: paginationQuerySchema }),
  asyncHandler(async (req, res) => {
    const result = await adminService.listFlaggedReviews({
      page: Number(req.query.page ?? 1),
      limit: Number(req.query.limit ?? 20)
    });
    sendSuccess(res, 200, 'Flagged reviews retrieved successfully', result);
  })
);

// Review management
router.get(
  '/reviews',
  validateRequest({ query: adminReviewsQuerySchema }),
  asyncHandler(async (req, res) => {
    const result = await adminService.listReviews({
      status: req.query.status as ReviewStatus | undefined,
      search: req.query.search as string | undefined,
      page: Number(req.query.page ?? 1),
      limit: Number(req.query.limit ?? 20)
    });
    sendSuccess(res, 200, 'Reviews retrieved successfully', result);
  })
);

router.patch(
  '/reviews/:id/status',
  validateRequest({ params: uuidParamSchema, body: adminUpdateReviewStatusSchema }),
  asyncHandler(async (req, res) => {
    const review = await adminService.setReviewStatus(req.params.id, req.body.status);
    sendSuccess(res, 200, `Review status updated to ${review.status}`, { review });
  })
);

router.delete(
  '/reviews/:id',
  validateRequest({ params: uuidParamSchema }),
  asyncHandler(async (req, res) => {
    await adminService.deleteReview(req.params.id);
    sendSuccess(res, 200, 'Review deleted successfully', {});
  })
);

export default router;
