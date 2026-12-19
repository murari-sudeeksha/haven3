import { analyticsManagement } from '../business-services/analyticsManagement';
import { moderationManagement } from '../business-services/moderationManagement';
import type {
  ListingStatus,
  ReviewStatus,
  UserRole,
  UserStatus
} from '../config/constants';
import { refreshTokenStore } from '../data-access/refreshTokenStore';
import { userRepository } from '../data-access/userRepository';
import { AppError } from '../utils/appError';
import { logger } from '../utils/logger';
import { buildPaginationMeta } from '../utils/pagination';
import { notificationService } from './notificationService';

export const adminService = {
  async getDashboardOverview() {
    return analyticsManagement.getAdminOverview();
  },

  async getReports(days = 30) {
    return analyticsManagement.getAdminReports(days);
  },

  async listUsers(options: {
    search?: string;
    role?: UserRole;
    status?: UserStatus;
    page: number;
    limit: number;
  }) {
    const { items, total } = await userRepository.findAllAdmin(options);
    return {
      items,
      pagination: buildPaginationMeta(options.page, options.limit, total)
    };
  },

  async getUserById(userId: string) {
    const user = await userRepository.findById(userId);
    if (!user) {
      throw AppError.notFound('User not found');
    }
    return user;
  },

  async setUserStatus(adminId: string, userId: string, status: UserStatus) {
    if (adminId === userId && status === 'INACTIVE') {
      throw AppError.badRequest('Administrators cannot deactivate their own account');
    }
    const updated = await userRepository.updateStatus(userId, status);
    if (!updated) {
      throw AppError.notFound('User not found');
    }
    if (status === 'INACTIVE') {
      await refreshTokenStore.revokeAllForUser(userId);
    }
    return updated;
  },

  async setUserRole(adminId: string, userId: string, role: UserRole) {
    if (adminId === userId && role !== 'ADMIN') {
      throw AppError.badRequest('Administrators cannot remove their own ADMIN role');
    }
    const updated = await userRepository.updateRole(userId, role);
    if (!updated) {
      throw AppError.notFound('User not found');
    }
    return updated;
  },

  async deleteUser(adminId: string, userId: string): Promise<void> {
    if (adminId === userId) {
      throw AppError.badRequest('Administrators cannot delete their own account');
    }
    const deleted = await userRepository.deleteById(userId);
    if (!deleted) {
      throw AppError.notFound('User not found');
    }
    await refreshTokenStore.revokeAllForUser(userId);
  },

  async listListings(options: {
    status?: ListingStatus;
    search?: string;
    page: number;
    limit: number;
  }) {
    return moderationManagement.listAllListings(options);
  },

  async listFlaggedListings(options: { page: number; limit: number }) {
    return moderationManagement.listFlaggedListings(options);
  },

  async getListingDetails(listingId: string) {
    return moderationManagement.getListingDetails(listingId);
  },

  async forceUnpublishListing(listingId: string) {
    const result = await moderationManagement.forceUnpublishListing(listingId);
    try {
      await notificationService.notifyPlatformUpdate(
        result.sellerId,
        `Your listing "${result.propertyTitle}" was unpublished by an administrator.`
      );
    } catch (err) {
      logger.warn('Failed to notify seller of forced unpublish', { error: err, listingId });
    }
    return result.listing;
  },

  async approveFlaggedListing(listingId: string) {
    const result = await moderationManagement.approveFlaggedListing(listingId);
    try {
      await notificationService.notifyListingPublished(result.sellerId, result.propertyTitle);
    } catch (err) {
      logger.warn('Failed to notify seller of listing approval', { error: err, listingId });
    }
    return result.listing;
  },

  async setListingStatus(listingId: string, status: ListingStatus) {
    const result = await moderationManagement.setListingStatus(listingId, status);
    return result.listing;
  },

  async deleteProperty(propertyId: string) {
    return moderationManagement.deleteProperty(propertyId);
  },

  async listReviews(options: {
    status?: ReviewStatus;
    search?: string;
    page: number;
    limit: number;
  }) {
    return moderationManagement.listAllReviews(options);
  },

  async listFlaggedReviews(options: { page: number; limit: number }) {
    return moderationManagement.listFlaggedReviews(options);
  },

  async setReviewStatus(reviewId: string, status: ReviewStatus) {
    return moderationManagement.setReviewStatus(reviewId, status);
  },

  async deleteReview(reviewId: string) {
    return moderationManagement.deleteReview(reviewId);
  }
};
