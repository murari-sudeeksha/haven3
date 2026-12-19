import { favoritesRepository } from '../data-access/favoritesRepository';
import { propertyRepository } from '../data-access/propertyRepository';
import { analyticsTracker } from '../integrations/analytics/inMemoryAnalyticsTracker';
import { AppError } from '../utils/appError';
import { buildPaginationMeta } from '../utils/pagination';

export const favoriteManagement = {
  async addFavorite(userId: string, propertyId: string) {
    const published = await propertyRepository.findPublishedDetailById(propertyId);
    if (!published) {
      throw AppError.notFound('Published property not found');
    }

    const existing = await favoritesRepository.findOne(userId, propertyId);
    if (existing) {
      throw AppError.conflict('Property is already in your favorites');
    }

    const favorite = await favoritesRepository.add(userId, propertyId);
    analyticsTracker.recordFavoriteAdded(propertyId);
    return favorite;
  },

  async removeFavorite(userId: string, propertyId: string): Promise<void> {
    const removed = await favoritesRepository.remove(userId, propertyId);
    if (!removed) {
      throw AppError.notFound('Favorite not found for this property');
    }
  },

  async listFavorites(userId: string, options: { page: number; limit: number }) {
    const { items, total } = await favoritesRepository.findByUser(userId, options);
    return {
      items,
      pagination: buildPaginationMeta(options.page, options.limit, total)
    };
  },

  async getBuyerDashboard(userId: string) {
    return favoritesRepository.getBuyerDashboardStats(userId);
  }
};
