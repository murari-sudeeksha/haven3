export interface NotificationDispatchPayload {
  userId: string;
  recipientEmail?: string | null;
  recipientPhone?: string | null;
  type: string;
  message: string;
  channel: 'IN_APP' | 'EMAIL' | 'SMS' | 'EMAIL_AND_IN_APP';
}

export interface NotificationSenderAdapter {
  send(payload: NotificationDispatchPayload): Promise<void>;
}
