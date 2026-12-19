import { io, type Socket } from 'socket.io-client';
import { getStoredAccessToken } from '@/api/client';

const SOCKET_URL = (import.meta.env.VITE_ASSET_BASE_URL as string | undefined) || undefined;

export function createAuthenticatedSocket(): Socket | null {
  const token = getStoredAccessToken();
  if (!token) return null;

  return io(SOCKET_URL, {
    transports: ['websocket', 'polling'],
    auth: { token },
    withCredentials: true,
    reconnection: true,
    reconnectionAttempts: 5,
    reconnectionDelay: 1200
  });
}
