import { inquiryManagement } from '../business-services/inquiryManagement';
import type { InquiryStatus, UserRole } from '../config/constants';
import { broadcastInquiryMessage } from '../socket/socketEmitter';
import { logger } from '../utils/logger';
import { notificationService } from './notificationService';

export const inquiryChatService = {
  async createInquiry(
    buyer: { id: string; name: string },
    propertyId: string,
    message: string
  ) {
    const result = await inquiryManagement.createInquiry(buyer.id, propertyId, message);
    await notificationService.notifyNewInquiry(
      result.sellerId,
      buyer.name,
      result.propertyTitle
    );
    return result.inquiry;
  },

  async listInquiriesForUser(
    actor: { id: string; role: UserRole },
    options: { status?: InquiryStatus; page: number; limit: number }
  ) {
    if (actor.role === 'SELLER') {
      return inquiryManagement.listSellerInquiries(actor.id, options);
    }
    return inquiryManagement.listBuyerInquiries(actor.id, options);
  },

  async listBuyerInquiries(
    buyerId: string,
    options: { status?: InquiryStatus; page: number; limit: number }
  ) {
    return inquiryManagement.listBuyerInquiries(buyerId, options);
  },

  async listSellerInquiries(
    sellerId: string,
    options: { status?: InquiryStatus; page: number; limit: number }
  ) {
    return inquiryManagement.listSellerInquiries(sellerId, options);
  },

  async getInquiryDetail(inquiryId: string, actor: { id: string; role: UserRole }) {
    return inquiryManagement.getInquiryWithHistory(inquiryId, actor);
  },

  async resolveInquiry(sellerId: string, inquiryId: string) {
    const updated = await inquiryManagement.resolveInquiry(sellerId, inquiryId);
    await notificationService.notifyPropertyUpdate(
      updated.buyer_id,
      'Your property inquiry has been marked as RESOLVED by the seller.'
    );
    return updated;
  },

  async verifyParticipant(inquiryId: string, userId: string) {
    return inquiryManagement.verifyInquiryParticipant(inquiryId, userId);
  },

  async getChatHistory(
    inquiryId: string,
    actor: { id: string; role: UserRole },
    options: { page: number; limit: number }
  ) {
    return inquiryManagement.getChatHistory(inquiryId, actor, options);
  },

  async sendMessage(
    inquiryId: string,
    sender: { id: string; name: string },
    body: string
  ) {
    // 1. Persist message in PostgreSQL FIRST.
    const { message, recipientId } = await inquiryManagement.persistChatMessage(
      inquiryId,
      sender.id,
      body
    );

    // 2. Broadcast ONLY after successful persistence.
    broadcastInquiryMessage(message);

    // 3. Notify the other participant in PostgreSQL + mock Email/SMS adapter.
    // Do not fail the caller after the message is already persisted and broadcast.
    try {
      await notificationService.notifyNewChatMessage(recipientId, sender.name, message.body);
    } catch (err) {
      logger.warn('Failed to create NEW_CHAT_MESSAGE notification', {
        error: err,
        inquiryId,
        recipientId
      });
    }

    return message;
  }
};
