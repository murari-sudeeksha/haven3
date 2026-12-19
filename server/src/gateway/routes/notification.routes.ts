import { Router } from 'express';
import { notificationService } from '../../application-services/notificationService';
import { asyncHandler } from '../../utils/asyncHandler';
import { sendSuccess } from '../../utils/response';
import { requireAuth } from '../middleware/authMiddleware';
import { validateRequest } from '../middleware/validateRequest';
import { listNotificationsQuerySchema } from '../validators/notification.validators';
import { uuidParamSchema } from '../validators/property.validators';

const router = Router();

router.use(requireAuth);

router.get(
  '/',
  validateRequest({ query: listNotificationsQuerySchema }),
  asyncHandler(async (req, res) => {
    const page = Number(req.query.page ?? 1);
    const limit = Number(req.query.limit ?? 20);
    const rawIsRead = req.query.isRead as boolean | undefined;

    const result = await notificationService.listForUser(req.user!.id, {
      isRead: rawIsRead,
      page,
      limit
    });
    sendSuccess(res, 200, 'Notifications retrieved successfully', result);
  })
);

router.get(
  '/unread-count',
  asyncHandler(async (req, res) => {
    const unreadCount = await notificationService.getUnreadCount(req.user!.id);
    sendSuccess(res, 200, 'Unread notification count retrieved successfully', {
      unreadCount
    });
  })
);

// Declare /read-all before /:id/read
router.patch(
  '/read-all',
  asyncHandler(async (req, res) => {
    const updatedCount = await notificationService.markAllAsRead(req.user!.id);
    sendSuccess(res, 200, 'All notifications marked as read', { updatedCount });
  })
);

router.patch(
  '/:id/read',
  validateRequest({ params: uuidParamSchema }),
  asyncHandler(async (req, res) => {
    const notification = await notificationService.markAsRead(req.user!.id, req.params.id);
    sendSuccess(res, 200, 'Notification marked as read', { notification });
  })
);

export default router;
