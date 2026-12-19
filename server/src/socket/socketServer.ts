import type { Server as HttpServer } from 'http';
import { Server, type Socket } from 'socket.io';
import { userManagement } from '../business-services/userManagement';
import { getEnv } from '../config/env';
import type { AuthenticatedUser } from '../types/auth.types';
import { verifyAccessToken } from '../utils/jwt';
import { logger } from '../utils/logger';
import { registerChatHandlers } from './chatHandlers';
import { setSocketServer } from './socketEmitter';

function extractSocketToken(socket: Socket): string | null {
  const authToken = socket.handshake.auth?.token;
  if (typeof authToken === 'string' && authToken.trim().length > 0) {
    return authToken.startsWith('Bearer ')
      ? authToken.slice('Bearer '.length).trim()
      : authToken.trim();
  }

  const header = socket.handshake.headers.authorization;
  if (typeof header === 'string' && header.startsWith('Bearer ')) {
    const token = header.slice('Bearer '.length).trim();
    return token.length > 0 ? token : null;
  }

  return null;
}

export function attachSocketServer(httpServer: HttpServer): Server {
  const env = getEnv();
  const allowedOrigins = env.CLIENT_URL.split(',').map((o) => o.trim()).filter(Boolean);

  const io = new Server(httpServer, {
    cors: {
      origin: allowedOrigins,
      credentials: true
    }
  });

  // Authenticate every Socket.IO connection via JWT and active user check.
  io.use(async (socket, next) => {
    try {
      const token = extractSocketToken(socket);
      if (!token) {
        next(new Error('Authentication required'));
        return;
      }

      const payload = verifyAccessToken(token);
      const user = await userManagement.getActiveUserById(payload.sub);

      const authUser: AuthenticatedUser = {
        id: user.id,
        role: user.role,
        email: user.email,
        name: user.name,
        status: user.status
      };
      socket.data.user = authUser;
      next();
    } catch (err) {
      logger.warn('Socket.IO authentication rejected', { error: err });
      next(new Error(err instanceof Error ? err.message : 'Unauthorized'));
    }
  });

  io.on('connection', (socket) => {
    const user = socket.data.user as AuthenticatedUser;
    logger.info('Socket.IO client connected', { socketId: socket.id, userId: user.id });

    registerChatHandlers(socket);

    socket.on('disconnect', (reason) => {
      logger.info('Socket.IO client disconnected', {
        socketId: socket.id,
        userId: user.id,
        reason
      });
    });
  });

  setSocketServer(io);
  return io;
}
