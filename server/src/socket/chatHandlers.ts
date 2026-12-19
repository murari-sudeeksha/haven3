import type { Socket } from 'socket.io';
import { z } from 'zod';
import { inquiryChatService } from '../application-services/inquiryChatService';
import type { AuthenticatedUser } from '../types/auth.types';
import { AppError } from '../utils/appError';
import { logger } from '../utils/logger';
import { getInquiryRoomName } from './socketEmitter';

const joinRoomSchema = z.object({
  inquiryId: z.string().uuid('Invalid inquiry UUID format')
});

const sendMessageSchema = z.object({
  inquiryId: z.string().uuid('Invalid inquiry UUID format'),
  body: z
    .string()
    .trim()
    .min(1, 'Message body cannot be empty')
    .max(2000, 'Message body cannot exceed 2000 characters')
});

type AckCallback = (response: Record<string, unknown>) => void;

function emitError(socket: Socket, err: unknown, ack?: AckCallback): void {
  const statusCode = err instanceof AppError ? err.statusCode : 500;
  const message =
    err instanceof AppError ? err.message : 'Unable to process chat event';

  socket.emit('error:event', { statusCode, message });
  if (typeof ack === 'function') {
    ack({ ok: false, statusCode, message });
  }
}

export function registerChatHandlers(socket: Socket): void {
  const user = socket.data.user as AuthenticatedUser;

  socket.on('inquiry:join', async (rawPayload: unknown, ack?: AckCallback) => {
    const parsed = joinRoomSchema.safeParse(rawPayload);
    if (!parsed.success) {
      emitError(socket, AppError.badRequest('Invalid inquiryId'), ack);
      return;
    }

    try {
      await inquiryChatService.verifyParticipant(parsed.data.inquiryId, user.id);
      const room = getInquiryRoomName(parsed.data.inquiryId);
      await socket.join(room);

      const response = { ok: true, inquiryId: parsed.data.inquiryId };
      socket.emit('inquiry:joined', { inquiryId: parsed.data.inquiryId });
      if (typeof ack === 'function') {
        ack(response);
      }
    } catch (err) {
      emitError(socket, err, ack);
    }
  });

  socket.on('inquiry:leave', async (rawPayload: unknown, ack?: AckCallback) => {
    const parsed = joinRoomSchema.safeParse(rawPayload);
    if (!parsed.success) {
      emitError(socket, AppError.badRequest('Invalid inquiryId'), ack);
      return;
    }

    const room = getInquiryRoomName(parsed.data.inquiryId);
    await socket.leave(room);
    if (typeof ack === 'function') {
      ack({ ok: true, inquiryId: parsed.data.inquiryId });
    }
  });

  socket.on('message:send', async (rawPayload: unknown, ack?: AckCallback) => {
    const parsed = sendMessageSchema.safeParse(rawPayload);
    if (!parsed.success) {
      const msg = parsed.error.issues[0]?.message ?? 'Invalid chat message payload';
      emitError(socket, AppError.badRequest(msg), ack);
      return;
    }

    try {
      // sender identity ALWAYS comes from authenticated socket.data.user — never client payload.
      const savedMessage = await inquiryChatService.sendMessage(
        parsed.data.inquiryId,
        { id: user.id, name: user.name },
        parsed.data.body
      );

      if (typeof ack === 'function') {
        ack({ ok: true, message: savedMessage });
      }
    } catch (err) {
      logger.warn('Socket message:send rejected', {
        userId: user.id,
        inquiryId: parsed.data.inquiryId,
        error: err
      });
      emitError(socket, err, ack);
    }
  });

  socket.on('typing:start', async (rawPayload: unknown) => {
    const parsed = joinRoomSchema.safeParse(rawPayload);
    if (!parsed.success) return;
    try {
      await inquiryChatService.verifyParticipant(parsed.data.inquiryId, user.id);
      socket.to(getInquiryRoomName(parsed.data.inquiryId)).emit('typing:start', {
        inquiryId: parsed.data.inquiryId,
        userId: user.id,
        name: user.name
      });
    } catch {
      // Ignore unauthorized typing events silently.
    }
  });

  socket.on('typing:stop', async (rawPayload: unknown) => {
    const parsed = joinRoomSchema.safeParse(rawPayload);
    if (!parsed.success) return;
    try {
      await inquiryChatService.verifyParticipant(parsed.data.inquiryId, user.id);
      socket.to(getInquiryRoomName(parsed.data.inquiryId)).emit('typing:stop', {
        inquiryId: parsed.data.inquiryId,
        userId: user.id
      });
    } catch {
      // Ignore unauthorized typing events silently.
    }
  });
}
