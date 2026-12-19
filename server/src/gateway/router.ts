import { Router } from 'express';
import adminRoutes from './routes/admin.routes';
import assistantRoutes from './routes/assistant.routes';
import authRoutes from './routes/auth.routes';
import buyerRoutes from './routes/buyer.routes';
import favoriteRoutes from './routes/favorite.routes';
import healthRoutes from './routes/health.routes';
import inquiryRoutes from './routes/inquiry.routes';
import integrationRoutes from './routes/integration.routes';
import listingRoutes from './routes/listing.routes';
import mediaRoutes from './routes/media.routes';
import notificationRoutes from './routes/notification.routes';
import profileRoutes from './routes/profile.routes';
import propertyRoutes from './routes/property.routes';
import reviewRoutes from './routes/review.routes';
import searchRoutes from './routes/search.routes';
import sellerRoutes from './routes/seller.routes';

const router = Router();

router.use('/health', healthRoutes);
router.use('/auth', authRoutes);

// Shared profile routes
router.use('/profile', profileRoutes);

// Phases 2–6: Core marketplace, communication, AI, Admin & Integrations
router.use('/buyer', buyerRoutes);
router.use('/seller', sellerRoutes);
router.use('/admin', adminRoutes);
router.use('/properties', propertyRoutes);
router.use('/listings', listingRoutes);
router.use('/media', mediaRoutes);
router.use('/favorites', favoriteRoutes);
router.use('/reviews', reviewRoutes);
router.use('/inquiries', inquiryRoutes);
router.use('/notifications', notificationRoutes);
router.use('/search', searchRoutes);
router.use('/assistant', assistantRoutes);
router.use('/integrations', integrationRoutes);

export default router;
