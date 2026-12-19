import type { InquiryStatus, UserRole } from '../config/constants';
import { inquiryRepository } from '../data-access/inquiryRepository';
import { propertyRepository } from '../data-access/propertyRepository';
import { analyticsTracker } from '../integrations/analytics/inMemoryAnalyticsTracker';
import type { ChatMessageRow, InquiryRow } from '../types/domain.types';
import { AppError } from '../utils/appError';
import { buildPaginationMeta } from '../utils/pagination';

export const inquiryManagement = {
  async createInquiry(buyerId: string, propertyId: string, message: string) {
    const published = await propertyRepository.findPublishedDetailById(propertyId);
    if (!published) {
      throw AppError.notFound('Published property not found');
    }
    if (published.property.seller_id === buyerId) {
      throw AppError.forbidden('You cannot submit an inquiry on your own property');
    }

    const inquiry = await inquiryRepository.create({
      propertyId,
      buyerId,
      sellerId: published.property.seller_id,
      message: message.trim()
    });

    analyticsTracker.recordInquiryCreated(propertyId);

    return {
      inquiry,
      sellerId: published.property.seller_id,
      propertyTitle: published.property.title
    };
  },

  async listBuyerInquiries(
    buyerId: string,
    options: { status?: InquiryStatus; page: number; limit: number }
  ) {
    const { items, total } = await inquiryRepository.findForParticipant('buyer_id', buyerId, options);
    return {
      items,
      pagination: buildPaginationMeta(options.page, options.limit, total)
    };
  },

  async listSellerInquiries(
    sellerId: string,
    options: { status?: InquiryStatus; page: number; limit: number }
  ) {
    const { items, total } = await inquiryRepository.findForParticipant(
      'seller_id',
      sellerId,
      options
    );
    return {
      items,
      pagination: buildPaginationMeta(options.page, options.limit, total)
    };
  },

  assertCanAccessInquiry(
    inquiry: Pick<InquiryRow, 'buyer_id' | 'seller_id'>,
    actor: { id: string; role: UserRole },
    allowAdmin: boolean
  ): void {
    const isParticipant = inquiry.buyer_id === actor.id || inquiry.seller_id === actor.id;
    const isAdminAllowed = allowAdmin && actor.role === 'ADMIN';
    if (!isParticipant && !isAdminAllowed) {
      throw AppError.forbidden('You do not have permission to access this inquiry');
    }
  },

  async getInquiryWithHistory(
    inquiryId: string,
    actor: { id: string; role: UserRole }
  ) {
    const detail = await inquiryRepository.findDetailById(inquiryId);
    if (!detail) {
      throw AppError.notFound('Inquiry not found');
    }
    this.assertCanAccessInquiry(detail.inquiry, actor, true);

    const messages = await inquiryRepository.getChatMessages(inquiryId, {
      page: 1,
      limit: 100
    });

    return {
      ...detail,
      messages: messages.items,
      messagesPagination: buildPaginationMeta(1, 100, messages.total)
    };
  },

  async resolveInquiry(sellerId: string, inquiryId: string): Promise<InquiryRow> {
    const inquiry = await inquiryRepository.findById(inquiryId);
    if (!inquiry) {
      throw AppError.notFound('Inquiry not found');
    }
    if (inquiry.seller_id !== sellerId) {
      throw AppError.forbidden('Only the property seller can resolve this inquiry');
    }
    const updated = await inquiryRepository.updateStatus(inquiryId, 'RESOLVED');
    if (!updated) {
      throw AppError.notFound('Inquiry not found');
    }
    return updated;
  },

  async verifyInquiryParticipant(inquiryId: string, userId: string): Promise<InquiryRow> {
    const inquiry = await inquiryRepository.findById(inquiryId);
    if (!inquiry) {
      throw AppError.notFound('Inquiry not found');
    }
    if (inquiry.buyer_id !== userId && inquiry.seller_id !== userId) {
      throw AppError.forbidden('Only the buyer and seller of this inquiry may participate');
    }
    return inquiry;
  },

  async getChatHistory(
    inquiryId: string,
    actor: { id: string; role: UserRole },
    options: { page: number; limit: number }
  ) {
    const inquiry = await inquiryRepository.findById(inquiryId);
    if (!inquiry) {
      throw AppError.notFound('Inquiry not found');
    }
    this.assertCanAccessInquiry(inquiry, actor, true);

    const { items, total } = await inquiryRepository.getChatMessages(inquiryId, options);
    return {
      items,
      pagination: buildPaginationMeta(options.page, options.limit, total)
    };
  },

  async persistChatMessage(
    inquiryId: string,
    senderId: string,
    body: string
  ): Promise<{ message: ChatMessageRow; recipientId: string; inquiry: InquiryRow }> {
    // Verify participant identity from authenticated senderId (never client payload).
    const inquiry = await this.verifyInquiryParticipant(inquiryId, senderId);
    const trimmed = body.trim();
    if (trimmed.length === 0) {
      throw AppError.badRequest('Message body cannot be empty');
    }

    const message = await inquiryRepository.createChatMessage({
      inquiryId,
      senderId,
      body: trimmed
    });

    const recipientId = inquiry.buyer_id === senderId ? inquiry.seller_id : inquiry.buyer_id;
    return { message, recipientId, inquiry };
  }
};
