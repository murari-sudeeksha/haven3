import type { UserRole, UserStatus } from '../config/constants';

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  phone: string | null;
  avatar: string | null;
  status: UserStatus;
  created_at: Date;
}

export interface UserRecord extends PublicUser {
  password_hash: string;
}

export interface AccessTokenPayload {
  sub: string;
  role: UserRole;
  type: 'access';
}

export interface RefreshTokenPayload {
  sub: string;
  role: UserRole;
  jti: string;
  type: 'refresh';
}

export interface AuthenticatedUser {
  id: string;
  role: UserRole;
  email: string;
  name: string;
  status: UserStatus;
}

export interface AuthTokenResult {
  accessToken: string;
  refreshToken: string;
  refreshTokenJti: string;
  refreshExpiresAt: Date;
}
