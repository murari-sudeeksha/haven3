import { userManagement, type RegisterUserData } from '../business-services/userManagement';
import { refreshTokenStore } from '../data-access/refreshTokenStore';
import type { AuthTokenResult, PublicUser } from '../types/auth.types';
import { AppError } from '../utils/appError';
import { issueTokenPair, verifyRefreshToken } from '../utils/jwt';

export interface AuthSessionResult {
  user: PublicUser;
  tokens: AuthTokenResult;
}

export const authService = {
  async register(data: RegisterUserData): Promise<AuthSessionResult> {
    const user = await userManagement.registerPublicUser(data);
    const tokens = issueTokenPair(user.id, user.role);
    await refreshTokenStore.save(tokens.refreshTokenJti, user.id, tokens.refreshExpiresAt);

    return { user, tokens };
  },

  async login(email: string, password: string): Promise<AuthSessionResult> {
    const userRecord = await userManagement.verifyCredentials(email, password);
    const user = userManagement.toPublicUser(userRecord);
    const tokens = issueTokenPair(user.id, user.role);
    await refreshTokenStore.save(tokens.refreshTokenJti, user.id, tokens.refreshExpiresAt);

    return { user, tokens };
  },

  async refresh(refreshToken: string | undefined): Promise<AuthSessionResult> {
    if (!refreshToken) {
      throw AppError.unauthorized('Refresh token is required');
    }

    const payload = verifyRefreshToken(refreshToken);
    const isValid = await refreshTokenStore.has(payload.jti, payload.sub);
    if (!isValid) {
      throw AppError.unauthorized('Refresh token has been revoked or expired');
    }

    const user = await userManagement.getActiveUserById(payload.sub);

    // Rotate refresh token: revoke the old JTI and issue a fresh pair.
    await refreshTokenStore.revoke(payload.jti);
    const tokens = issueTokenPair(user.id, user.role);
    await refreshTokenStore.save(tokens.refreshTokenJti, user.id, tokens.refreshExpiresAt);

    return { user, tokens };
  },

  async logout(refreshToken: string | undefined): Promise<void> {
    if (!refreshToken) {
      return;
    }
    try {
      const payload = verifyRefreshToken(refreshToken);
      await refreshTokenStore.revoke(payload.jti);
    } catch {
      // Logout is idempotent: ignore invalid/expired tokens on clear.
    }
  },

  async getCurrentUser(userId: string): Promise<PublicUser> {
    return userManagement.getActiveUserById(userId);
  },

  async changePassword(
    userId: string,
    currentPassword: string,
    newPassword: string
  ): Promise<void> {
    await userManagement.changePassword(userId, currentPassword, newPassword);
    // Invalidate all existing refresh tokens after password change.
    await refreshTokenStore.revokeAllForUser(userId);
  }
};
