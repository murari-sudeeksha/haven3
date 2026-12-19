import { notificationsRepository } from '../data-access/notificationsRepository';
import { userRepository } from '../data-access/userRepository';
import { notificationSender } from '../integrations/email-sms/mockNotificationSender';
import type { NotificationRow } from '../types/domain.types';
import { AppError } from '../utils/appError';
import { logger } from '../utils/logger';
import { buildPaginationMeta } from '../utils/pagination';

export type NotificationEventType =
  | 'NEW_INQUIRY'
  | 'NEW_CHAT_MESSAGE'
  | 'LISTING_PUBLISHED'
  | 'NEW_REVIEW'
  | 'PROPERTY_UPDATE'
  | 'PLATFORM_UPDATE';

export interface CreateNotificationInput {
  userId: string;
  type: NotificationEventType;
  message: string;
  channel?: 'IN_APP' | 'EMAIL' | 'SMS' | 'EMAIL_AND_IN_APP';
}

export const notificationService = {
  async notify(input: CreateNotificationInput): Promise<NotificationRow> {
    const channel = input.channel ?? 'EMAIL_AND_IN_APP';

    const saved = await notificationsRepository.create({
      userId: input.userId,
      type: input.type,
      message: input.message,
      channel
    });

    // Dispatch via Email/SMS adapter without failing primary flow on delivery log errors.
    try {
      const recipient = await userRepository.findById(input.userId);
      await notificationSender.send({
        userId: input.userId,
        recipientEmail: recipient?.email ?? null,
        recipientPhone: recipient?.phone ?? null,
        type: input.type,
        message: input.message,
        channel
      });
    } catch (err) {
      logger.warn('Notification adapter delivery failed', {
        error: err,
        userId: input.userId,
        type: input.type
      });
    }

    return saved;
  },

  async notifyNewInquiry(sellerId: string, buyerName: string, propertyTitle: string) {
    return this.notify({
      userId: sellerId,
      type: 'NEW_INQUIRY',
      message: `${buyerName} sent an inquiry about "${propertyTitle}".`,
      channel: 'EMAIL_AND_IN_APP'
    });
  },

  async notifyNewChatMessage(recipientId: string, senderName: string, preview: string) {
    const clipped = preview.length > 80 ? `${preview.slice(0, 77)}...` : preview;
    return this.notify({
      userId: recipientId,
      type: 'NEW_CHAT_MESSAGE',
      message: `New message from ${senderName}: "${clipped}"`,
      channel: 'EMAIL_AND_IN_APP'
    });
  },

  async notifyListingPublished(sellerId: string, propertyTitle: string) {
    return this.notify({
      userId: sellerId,
      type: 'LISTING_PUBLISHED',
      message: `Your listing "${propertyTitle}" is now PUBLISHED and visible to buyers.`,
      channel: 'EMAIL_AND_IN_APP'
    });
  },

  async notifyNewReview(sellerId: string, propertyTitle: string, rating: number) {
    return this.notify({
      userId: sellerId,
      type: 'NEW_REVIEW',
      message: `Your property "${propertyTitle}" received a new ${rating}-star review.`,
      channel: 'EMAIL_AND_IN_APP'
    });
  },

  async notifyPropertyUpdate(userId: string, message: string) {
    return this.notify({
      userId,
      type: 'PROPERTY_UPDATE',
      message,
      channel: 'EMAIL_AND_IN_APP'
    });
  },

  async notifyPlatformUpdate(userId: string, message: string) {
    return this.notify({
      userId,
      type: 'PLATFORM_UPDATE',
      message,
      channel: 'IN_APP'
    });
  },

  async listForUser(
    userId: string,
    options: { isRead?: boolean; page: number; limit: number }
  ) {
    const { items, total } = await notificationsRepository.findByUser(userId, options);
    return {
      items,
      pagination: buildPaginationMeta(options.page, options.limit, total)
    };
  },

  async getUnreadCount(userId: string): Promise<number> {
    return notificationsRepository.getUnreadCount(userId);
  },

  async markAsRead(userId: string, notificationId: string): Promise<NotificationRow> {
    const existing = await notificationsRepository.findById(notificationId);
    if (!existing) {
      throw AppError.notFound('Notification not found');
    }
    if (existing.user_id !== userId) {
      throw AppError.forbidden('You do not have permission to modify this notification');
    }
    const updated = await notificationsRepository.markAsRead(notificationId, userId);
    if (!updated) {
      throw AppError.notFound('Notification not found');
    }
    return updated;
  },

  async markAllAsRead(userId: string): Promise<number> {
    return notificationsRepository.markAllAsRead(userId);
  }
};
