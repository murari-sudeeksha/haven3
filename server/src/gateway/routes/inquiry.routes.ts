import { Router } from 'express';
import { inquiryChatService } from '../../application-services/inquiryChatService';
import type { InquiryStatus } from '../../config/constants';
import { asyncHandler } from '../../utils/asyncHandler';
import { sendSuccess } from '../../utils/response';
import { requireAuth } from '../middleware/authMiddleware';
import { requireBuyer, requireRole, requireSeller } from '../middleware/roleGuard';
import { validateRequest } from '../middleware/validateRequest';
import {
  createInquirySchema,
  inquiryIdParamSchema,
  listInquiriesQuerySchema,
  sendMessageSchema
} from '../validators/inquiry.validators';
import { paginationQuerySchema, uuidParamSchema } from '../validators/property.validators';

const router = Router();

router.use(requireAuth);

// Create inquiry (BUYER only)
router.post(
  '/',
  requireBuyer,
  validateRequest({ body: createInquirySchema }),
  asyncHandler(async (req, res) => {
    const inquiry = await inquiryChatService.createInquiry(
      { id: req.user!.id, name: req.user!.name },
      req.body.propertyId,
      req.body.message
    );
    sendSuccess(res, 201, 'Inquiry submitted successfully', { inquiry });
  })
);

// List caller's own inquiries (BUYER or SELLER)
router.get(
  '/',
  requireRole('BUYER', 'SELLER'),
  validateRequest({ query: listInquiriesQuerySchema }),
  asyncHandler(async (req, res) => {
    const page = Number(req.query.page ?? 1);
    const limit = Number(req.query.limit ?? 20);
    const status = req.query.status as InquiryStatus | undefined;

    const result = await inquiryChatService.listInquiriesForUser(
      { id: req.user!.id, role: req.user!.role },
      { status, page, limit }
    );
    sendSuccess(res, 200, 'Inquiries retrieved successfully', result);
  })
);

// View inquiry detail with property, buyer, seller & chat history (participant or ADMIN)
router.get(
  '/:id',
  validateRequest({ params: uuidParamSchema }),
  asyncHandler(async (req, res) => {
    const detail = await inquiryChatService.getInquiryDetail(req.params.id, {
      id: req.user!.id,
      role: req.user!.role
    });
    sendSuccess(res, 200, 'Inquiry details retrieved successfully', detail);
  })
);

// Resolve inquiry (SELLER owner only)
router.patch(
  '/:id/resolve',
  requireSeller,
  validateRequest({ params: uuidParamSchema }),
  asyncHandler(async (req, res) => {
    const inquiry = await inquiryChatService.resolveInquiry(req.user!.id, req.params.id);
    sendSuccess(res, 200, 'Inquiry marked as resolved', { inquiry });
  })
);

// REST chat history (participant or ADMIN)
router.get(
  '/:inquiryId/messages',
  validateRequest({ params: inquiryIdParamSchema, query: paginationQuerySchema }),
  asyncHandler(async (req, res) => {
    const page = Number(req.query.page ?? 1);
    const limit = Number(req.query.limit ?? 50);
    const result = await inquiryChatService.getChatHistory(
      req.params.inquiryId,
      { id: req.user!.id, role: req.user!.role },
      { page, limit }
    );
    sendSuccess(res, 200, 'Chat history retrieved successfully', result);
  })
);

// REST fallback send message (persists FIRST, then broadcasts to Socket.IO room & notifies)
router.post(
  '/:inquiryId/messages',
  validateRequest({ params: inquiryIdParamSchema, body: sendMessageSchema }),
  asyncHandler(async (req, res) => {
    const message = await inquiryChatService.sendMessage(
      req.params.inquiryId,
      { id: req.user!.id, name: req.user!.name },
      req.body.body
    );
    sendSuccess(res, 201, 'Message sent successfully', { message });
  })
);

export default router;
