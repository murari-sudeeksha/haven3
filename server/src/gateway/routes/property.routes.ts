import { Router } from 'express';
import { propertyService } from '../../application-services/propertyService';
import { searchService } from '../../application-services/searchService';
import { UPLOAD_CONFIG } from '../../config/constants';
import { propertyManagement } from '../../business-services/propertyManagement';
import type { PropertySortOption } from '../../data-access/propertyRepository';
import { storageAdapter } from '../../integrations/storage/localStorageAdapter';
import { AppError } from '../../utils/appError';
import { asyncHandler } from '../../utils/asyncHandler';
import { detectAllowedMediaType } from '../../utils/fileValidation';
import { sendSuccess } from '../../utils/response';
import { optionalAuth, requireAuth } from '../middleware/authMiddleware';
import { requireBuyer, requireSeller } from '../middleware/roleGuard';
import { uploadPropertyMediaMiddleware } from '../middleware/uploadMiddleware';
import { validateRequest } from '../middleware/validateRequest';
import { reorderMediaSchema } from '../validators/media.validators';
import {
  createPropertySchema,
  paginationQuerySchema,
  propertyIdParamSchema,
  updatePropertySchema,
  uuidParamSchema
} from '../validators/property.validators';
import { createReviewSchema } from '../validators/review.validators';
import { featuredQuerySchema, propertySearchQuerySchema } from '../validators/search.validators';

const router = Router();

function mapPropertyInput(body: Record<string, unknown>) {
  return {
    title: body.title as string,
    description: (body.description as string | null | undefined) ?? null,
    type: body.type as string,
    price: body.price as number,
    bedrooms: (body.bedrooms as number | null | undefined) ?? null,
    bathrooms: (body.bathrooms as number | null | undefined) ?? null,
    areaSqft: (body.area_sqft as number | null | undefined) ?? null,
    address: (body.address as string | null | undefined) ?? null,
    city: (body.city as string | null | undefined) ?? null,
    state: (body.state as string | null | undefined) ?? null,
    lat: (body.lat as number | null | undefined) ?? null,
    lng: (body.lng as number | null | undefined) ?? null,
    amenities: (body.amenities as string[] | undefined) ?? []
  };
}

function mapUpdateInput(body: Record<string, unknown>) {
  const mapped: Record<string, unknown> = {};
  for (const key of [
    'title',
    'description',
    'type',
    'price',
    'bedrooms',
    'bathrooms',
    'address',
    'city',
    'state',
    'lat',
    'lng',
    'amenities'
  ]) {
    if (body[key] !== undefined) {
      mapped[key] = body[key];
    }
  }
  if (body.area_sqft !== undefined) {
    mapped.areaSqft = body.area_sqft;
  }
  return mapped;
}

// Public property search (PUBLISHED listings + ACTIVE sellers only)
router.get(
  '/',
  validateRequest({ query: propertySearchQuerySchema }),
  asyncHandler(async (req, res) => {
    const queryObj = req.query as unknown as {
      city?: string;
      state?: string;
      minPrice?: number;
      maxPrice?: number;
      bedrooms?: number;
      bathrooms?: number;
      type?: string;
      amenities?: string[];
      q?: string;
      sort: PropertySortOption;
      page: number;
      limit: number;
    };

    const result = await searchService.searchProperties(queryObj);
    sendSuccess(res, 200, 'Properties retrieved successfully', result);
  })
);

// Featured properties (MUST be declared before /:id)
router.get(
  '/featured',
  validateRequest({ query: featuredQuerySchema }),
  asyncHandler(async (req, res) => {
    const limit = Number(req.query.limit ?? 10);
    const result = await searchService.getFeaturedProperties(limit);
    sendSuccess(res, 200, 'Featured properties retrieved successfully', result);
  })
);

// Public property detail (PUBLISHED listing + ACTIVE seller only)
router.get(
  '/:id',
  validateRequest({ params: uuidParamSchema }),
  asyncHandler(async (req, res) => {
    const detail = await searchService.getPropertyDetail(req.params.id);
    sendSuccess(res, 200, 'Property details retrieved successfully', detail);
  })
);

// Public visible reviews & rating summary for a property
router.get(
  '/:propertyId/reviews',
  validateRequest({ params: propertyIdParamSchema, query: paginationQuerySchema }),
  asyncHandler(async (req, res) => {
    const page = Number(req.query.page ?? 1);
    const limit = Number(req.query.limit ?? 20);
    const result = await propertyService.listVisibleReviews(req.params.propertyId, {
      page,
      limit
    });
    sendSuccess(res, 200, 'Property reviews retrieved successfully', result);
  })
);

// Create a review on a published property (BUYER only)
router.post(
  '/:propertyId/reviews',
  requireAuth,
  requireBuyer,
  validateRequest({ params: propertyIdParamSchema, body: createReviewSchema }),
  asyncHandler(async (req, res) => {
    const result = await propertyService.createReview(
      req.user!.id,
      req.params.propertyId,
      req.body
    );
    sendSuccess(res, 201, 'Review submitted successfully', { review: result.review });
  })
);

// Create property + auto DRAFT listing (SELLER only)
router.post(
  '/',
  requireAuth,
  requireSeller,
  validateRequest({ body: createPropertySchema }),
  asyncHandler(async (req, res) => {
    const result = await propertyService.createProperty(
      req.user!.id,
      mapPropertyInput(req.body)
    );
    sendSuccess(res, 201, 'Property created with DRAFT listing', result);
  })
);

// Update own property (SELLER owner only)
router.patch(
  '/:id',
  requireAuth,
  requireSeller,
  validateRequest({ params: uuidParamSchema, body: updatePropertySchema }),
  asyncHandler(async (req, res) => {
    const property = await propertyService.updateProperty(
      req.user!.id,
      req.params.id,
      mapUpdateInput(req.body)
    );
    sendSuccess(res, 200, 'Property updated successfully', { property });
  })
);

// Delete own property (SELLER owner only)
router.delete(
  '/:id',
  requireAuth,
  requireSeller,
  validateRequest({ params: uuidParamSchema }),
  asyncHandler(async (req, res) => {
    await propertyService.deleteProperty(req.user!.id, req.params.id);
    sendSuccess(res, 200, 'Property deleted successfully', {});
  })
);

// List property media (public if PUBLISHED + ACTIVE seller; always allowed for owner/admin)
router.get(
  '/:propertyId/media',
  optionalAuth,
  validateRequest({ params: propertyIdParamSchema }),
  asyncHandler(async (req, res) => {
    const actor = req.user ? { id: req.user.id, role: req.user.role } : undefined;
    const media = await propertyService.listPropertyMedia(req.params.propertyId, actor);
    sendSuccess(res, 200, 'Property media retrieved successfully', { media });
  })
);

// Pre-check ownership before Multer writes files to disk
const ensureOwnsPropertyBeforeUpload = asyncHandler(async (req, _res, next) => {
  await propertyManagement.ensureSellerOwnsProperty(req.user!.id, req.params.propertyId);
  next();
});

// Drag-and-drop-compatible multiple image/video upload
router.post(
  '/:propertyId/media',
  requireAuth,
  requireSeller,
  validateRequest({ params: propertyIdParamSchema }),
  ensureOwnsPropertyBeforeUpload,
  uploadPropertyMediaMiddleware.array('files', 15),
  asyncHandler(async (req, res) => {
    const uploaded = (req.files as Express.Multer.File[] | undefined) ?? [];
    if (uploaded.length === 0) {
      throw AppError.badRequest('At least one file is required (field name: files)');
    }

    const mappedFiles = [];
    for (const file of uploaded) {
      const mediaType = detectAllowedMediaType(file.mimetype, file.originalname);
      if (!mediaType) {
        await Promise.all(
          uploaded.map((f) =>
            storageAdapter.deleteByUrl(storageAdapter.buildPublicUrl('properties', f.filename))
          )
        );
        throw AppError.badRequest('Unsupported media file type');
      }
      if (mediaType === 'IMAGE' && file.size > UPLOAD_CONFIG.MAX_IMAGE_BYTES) {
        await Promise.all(
          uploaded.map((f) =>
            storageAdapter.deleteByUrl(storageAdapter.buildPublicUrl('properties', f.filename))
          )
        );
        throw AppError.payloadTooLarge('Image files must be 5 MB or smaller');
      }
      mappedFiles.push({
        filename: file.filename,
        mediaType
      });
    }

    const media = await propertyService.uploadPropertyMedia(
      req.user!.id,
      req.params.propertyId,
      mappedFiles
    );
    sendSuccess(res, 201, 'Media uploaded successfully', { media });
  })
);

// Reorder property media
router.patch(
  '/:propertyId/media/reorder',
  requireAuth,
  requireSeller,
  validateRequest({ params: propertyIdParamSchema, body: reorderMediaSchema }),
  asyncHandler(async (req, res) => {
    const media = await propertyService.reorderPropertyMedia(
      req.user!.id,
      req.params.propertyId,
      req.body.items
    );
    sendSuccess(res, 200, 'Media order updated successfully', { media });
  })
);

export default router;
