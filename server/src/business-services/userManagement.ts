import type { PublicRegistrationRole } from '../config/constants';
import { userRepository, type UpdateProfileInput } from '../data-access/userRepository';
import { storageAdapter } from '../integrations/storage/localStorageAdapter';
import type { PublicUser, UserRecord } from '../types/auth.types';
import { AppError } from '../utils/appError';
import { hashPassword, verifyPassword } from '../utils/password';

export interface RegisterUserData {
  name: string;
  email: string;
  password: string;
  role: PublicRegistrationRole;
  phone?: string;
}

export const userManagement = {
  async registerPublicUser(data: RegisterUserData): Promise<PublicUser> {
    const normalizedEmail = data.email.trim().toLowerCase();
    const existing = await userRepository.findByEmail(normalizedEmail);
    if (existing) {
      throw AppError.conflict('An account with this email already exists');
    }

    const passwordHash = await hashPassword(data.password);

    return userRepository.create({
      name: data.name,
      email: normalizedEmail,
      passwordHash,
      role: data.role,
      phone: data.phone ?? null,
      status: 'ACTIVE'
    });
  },

  async verifyCredentials(email: string, plainPassword: string): Promise<UserRecord> {
    const normalizedEmail = email.trim().toLowerCase();
    const user = await userRepository.findByEmailWithPassword(normalizedEmail);

    if (!user) {
      throw AppError.unauthorized('Invalid email or password');
    }

    const passwordMatches = await verifyPassword(plainPassword, user.password_hash);
    if (!passwordMatches) {
      throw AppError.unauthorized('Invalid email or password');
    }

    if (user.status !== 'ACTIVE') {
      throw AppError.forbidden('Your account is inactive. Please contact support.');
    }

    return user;
  },

  async getActiveUserById(userId: string): Promise<PublicUser> {
    const user = await userRepository.findById(userId);
    if (!user) {
      throw AppError.unauthorized('Account not found');
    }
    if (user.status !== 'ACTIVE') {
      throw AppError.forbidden('Your account is inactive. Please contact support.');
    }
    return user;
  },

  async getProfile(userId: string): Promise<PublicUser> {
    const user = await userRepository.findById(userId);
    if (!user) {
      throw AppError.notFound('User not found');
    }
    return user;
  },

  async updateProfile(userId: string, input: UpdateProfileInput): Promise<PublicUser> {
    const updated = await userRepository.updateProfile(userId, input);
    if (!updated) {
      throw AppError.notFound('User not found');
    }
    return updated;
  },

  async updateAvatar(userId: string, filename: string): Promise<PublicUser> {
    const current = await userRepository.findById(userId);
    if (!current) {
      throw AppError.notFound('User not found');
    }

    const newAvatarUrl = storageAdapter.buildPublicUrl('avatars', filename);
    const updated = await userRepository.updateAvatar(userId, newAvatarUrl);
    if (!updated) {
      throw AppError.notFound('User not found');
    }

    if (current.avatar && current.avatar !== newAvatarUrl) {
      await storageAdapter.deleteByUrl(current.avatar);
    }

    return updated;
  },

  async changePassword(
    userId: string,
    currentPassword: string,
    newPassword: string
  ): Promise<void> {
    const user = await userRepository.findByIdWithPassword(userId);
    if (!user) {
      throw AppError.notFound('User not found');
    }

    const matches = await verifyPassword(currentPassword, user.password_hash);
    if (!matches) {
      throw AppError.unauthorized('Current password is incorrect');
    }

    const isSame = await verifyPassword(newPassword, user.password_hash);
    if (isSame) {
      throw AppError.badRequest('New password must be different from the current password');
    }

    const newHash = await hashPassword(newPassword);
    await userRepository.updatePasswordHash(userId, newHash);
  },

  toPublicUser(user: UserRecord): PublicUser {
    const { password_hash: _passwordHash, ...publicUser } = user;
    return publicUser;
  }
};
