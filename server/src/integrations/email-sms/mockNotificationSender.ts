import { logger } from '../../utils/logger';
import type {
  NotificationDispatchPayload,
  NotificationSenderAdapter
} from './notificationSender.interface';

/**
 * Mock Email/SMS adapter that logs outgoing notifications without requiring
 * external SMTP/Twilio credentials. Replaceable with a real provider adapter.
 */
export class MockNotificationSender implements NotificationSenderAdapter {
  async send(payload: NotificationDispatchPayload): Promise<void> {
    logger.info('Mock Email/SMS notification dispatched', {
      adapter: 'mock-email-sms',
      userId: payload.userId,
      type: payload.type,
      channel: payload.channel,
      hasEmail: Boolean(payload.recipientEmail),
      hasPhone: Boolean(payload.recipientPhone),
      messagePreview: payload.message.slice(0, 120)
    });
  }
}

export const notificationSender: NotificationSenderAdapter = new MockNotificationSender();
