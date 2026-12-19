import { Router } from 'express';
import { propertyManagement } from '../../business-services/propertyManagement';
import { geocoderAdapter } from '../../integrations/map-location/mockGeocoder';
import { paymentGatewayAdapter } from '../../integrations/payment/mockPaymentGateway';
import { asyncHandler } from '../../utils/asyncHandler';
import { sendSuccess } from '../../utils/response';
import { requireAuth } from '../middleware/authMiddleware';
import { requireRole, requireSeller } from '../middleware/roleGuard';
import { validateRequest } from '../middleware/validateRequest';
import {
  featuredPaymentBodySchema,
  geocodeBodySchema
} from '../validators/integration.validators';

const router = Router();

router.use(requireAuth);

router.post(
  '/geocode',
  requireRole('SELLER', 'ADMIN'),
  validateRequest({ body: geocodeBodySchema }),
  asyncHandler(async (req, res) => {
    const result = await geocoderAdapter.geocode(req.body);
    sendSuccess(res, 200, 'Address geocoded (mock adapter)', result);
  })
);

router.post(
  '/payments/featured-listing',
  requireSeller,
  validateRequest({ body: featuredPaymentBodySchema }),
  asyncHandler(async (req, res) => {
    // Ensure seller owns the property before creating checkout
    await propertyManagement.ensureSellerOwnsProperty(req.user!.id, req.body.propertyId);

    const payment = await paymentGatewayAdapter.createFeaturedListingPayment({
      propertyId: req.body.propertyId,
      sellerId: req.user!.id,
      plan: req.body.plan
    });
    sendSuccess(res, 200, 'Featured listing mock payment completed', payment);
  })
);

export default router;
