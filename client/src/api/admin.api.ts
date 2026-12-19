import type {
  ApiResponse,
  ListingStatus,
  PaginatedResult,
  ReviewStatus,
  User,
  UserRole,
  UserStatus
} from '@/types';
import { apiClient } from './client';
import type { SellerListingItem } from './seller.api';

export interface AdminListingItem extends SellerListingItem {
  seller_name: string;
  seller_email: string;
  property_address: string | null;
}

export interface AdminReviewItem {
  id: string;
  property_id: string;
  user_id: string;
  rating: number;
  comment: string | null;
  status: ReviewStatus;
  property_title: string;
  property_city: string | null;
  reviewer_name: string;
  reviewer_email: string;
}

export interface AdminOverviewResponse {
  users: {
    total: number;
    buyers: number;
    sellers: number;
    admins: number;
    active: number;
    inactive: number;
  };
  properties: { total: number };
  listingsByStatus: {
    DRAFT: number;
    PUBLISHED: number;
    UNPUBLISHED: number;
    FLAGGED: number;
  };
  totalPublishedListings: number;
  totalInquiries: number;
  moderationQueue: {
    flaggedListings: number;
    flaggedReviews: number;
  };
  platformActivity: {
    totalSearches: number;
    totalPropertyViews: number;
    totalFavoritesAdded: number;
    totalInquiriesCreated: number;
    popularSearchTerms: Array<{ term: string; count: number }>;
    startedAt: string;
  };
  analyticsNotice: string;
}

export interface AdminReportsResponse {
  userStatistics: AdminOverviewResponse['users'];
  buyersVsSellers: { buyers: number; sellers: number };
  listingsByCity: Array<{ city: string; count: number }>;
  publishedVsUnpublished: { published: number; unpublished: number; draft: number; flagged: number };
  inquiriesOverTime: Array<{ date: string; count: number }>;
  topPropertiesByFavorites: Array<{
    property_id: string;
    title: string;
    city: string | null;
    price: number;
    favorite_count: number;
  }>;
  topPropertiesByInquiries: Array<{
    property_id: string;
    title: string;
    city: string | null;
    price: number;
    inquiry_count: number;
  }>;
  popularSearchTerms: Array<{ term: string; count: number }>;
  platformActivity: {
    totalSearches: number;
    totalPropertyViews: number;
    totalFavoritesAdded: number;
    totalInquiriesCreated: number;
    topViewedProperties: Array<{ propertyId: string; views: number }>;
    startedAt: string;
    isPersistent: boolean;
  };
  analyticsNotice: string;
}

export const adminApi = {
  async getOverview(): Promise<AdminOverviewResponse> {
    const res = await apiClient.get<ApiResponse<AdminOverviewResponse>>('/admin/dashboard');
    return res.data.data;
  },

  async getReports(days = 30): Promise<AdminReportsResponse> {
    const res = await apiClient.get<ApiResponse<AdminReportsResponse>>('/admin/analytics/reports', {
      params: { days }
    });
    return res.data.data;
  },

  async listUsers(options?: {
    search?: string;
    role?: UserRole;
    status?: UserStatus;
    page?: number;
    limit?: number;
  }): Promise<PaginatedResult<User>> {
    const res = await apiClient.get<ApiResponse<PaginatedResult<User>>>('/admin/users', {
      params: options
    });
    return res.data.data;
  },

  async setUserStatus(userId: string, status: UserStatus): Promise<User> {
    const res = await apiClient.patch<ApiResponse<{ user: User }>>(
      `/admin/users/${userId}/status`,
      { status }
    );
    return res.data.data.user;
  },

  async setUserRole(userId: string, role: UserRole): Promise<User> {
    const res = await apiClient.patch<ApiResponse<{ user: User }>>(
      `/admin/users/${userId}/role`,
      { role }
    );
    return res.data.data.user;
  },

  async deleteUser(userId: string): Promise<void> {
    await apiClient.delete(`/admin/users/${userId}`);
  },

  async listListings(options?: {
    status?: ListingStatus;
    search?: string;
    page?: number;
    limit?: number;
  }): Promise<PaginatedResult<AdminListingItem>> {
    const res = await apiClient.get<ApiResponse<PaginatedResult<AdminListingItem>>>(
      '/admin/listings',
      { params: options }
    );
    return res.data.data;
  },

  async forceUnpublishListing(listingId: string) {
    await apiClient.patch(`/admin/listings/${listingId}/unpublish`);
  },

  async setListingStatus(listingId: string, status: ListingStatus) {
    await apiClient.patch(`/admin/listings/${listingId}/status`, { status });
  },

  async deleteProperty(propertyId: string): Promise<void> {
    await apiClient.delete(`/admin/properties/${propertyId}`);
  },

  async listFlaggedListings(page = 1, limit = 20): Promise<PaginatedResult<AdminListingItem>> {
    const res = await apiClient.get<ApiResponse<PaginatedResult<AdminListingItem>>>(
      '/admin/moderation/listings',
      { params: { page, limit } }
    );
    return res.data.data;
  },

  async approveFlaggedListing(listingId: string) {
    await apiClient.patch(`/admin/moderation/listings/${listingId}/approve`);
  },

  async listFlaggedReviews(page = 1, limit = 20): Promise<PaginatedResult<AdminReviewItem>> {
    const res = await apiClient.get<ApiResponse<PaginatedResult<AdminReviewItem>>>(
      '/admin/moderation/reviews',
      { params: { page, limit } }
    );
    return res.data.data;
  },

  async listReviews(options?: {
    status?: ReviewStatus;
    search?: string;
    page?: number;
    limit?: number;
  }): Promise<PaginatedResult<AdminReviewItem>> {
    const res = await apiClient.get<ApiResponse<PaginatedResult<AdminReviewItem>>>(
      '/admin/reviews',
      { params: options }
    );
    return res.data.data;
  },

  async setReviewStatus(reviewId: string, status: ReviewStatus) {
    await apiClient.patch(`/admin/reviews/${reviewId}/status`, { status });
  },

  async deleteReview(reviewId: string): Promise<void> {
    await apiClient.delete(`/admin/reviews/${reviewId}`);
  }
};
