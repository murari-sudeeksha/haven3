import type { Server } from 'socket.io';
import type { ChatMessageRow } from '../types/domain.types';

let activeIo: Server | null = null;

export function setSocketServer(io: Server | null): void {
  activeIo = io;
}

export function getInquiryRoomName(inquiryId: string): string {
  return `inquiry:${inquiryId}`;
}

export function broadcastInquiryMessage(message: ChatMessageRow): void {
  if (!activeIo) {
    return;
  }
  activeIo.to(getInquiryRoomName(message.inquiry_id)).emit('message:new', message);
}
