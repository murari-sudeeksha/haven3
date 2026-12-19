import { favoriteManagement } from '../business-services/favoriteManagement';
import { userManagement } from '../business-services/userManagement';
import type { UpdateProfileInput } from '../data-access/userRepository';
import type { PublicUser } from '../types/auth.types';

export const userService = {
  async getProfile(userId: string): Promise<PublicUser> {
    return userManagement.getProfile(userId);
  },

  async updateProfile(userId: string, input: UpdateProfileInput): Promise<PublicUser> {
    return userManagement.updateProfile(userId, input);
  },

  async updateAvatar(userId: string, filename: string): Promise<PublicUser> {
    return userManagement.updateAvatar(userId, filename);
  },

  async addFavorite(userId: string, propertyId: string) {
    return favoriteManagement.addFavorite(userId, propertyId);
  },

  async removeFavorite(userId: string, propertyId: string) {
    return favoriteManagement.removeFavorite(userId, propertyId);
  },

  async listFavorites(userId: string, options: { page: number; limit: number }) {
    return favoriteManagement.listFavorites(userId, options);
  },

  async getBuyerDashboard(userId: string) {
    return favoriteManagement.getBuyerDashboard(userId);
  }
};
