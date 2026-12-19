import type {
  AiSearchResult,
  ApiResponse,
  AssistantChatResult,
  FavoritePropertyItem,
  InquiryDetailResponse,
  InquiryStatus,
  InquirySummary,
  ChatMessage,
  NotificationItem,
  PaginatedResult,
  PropertyDetailResponse,
  PublicPropertySummary,
  RatingSummary,
  ReviewItem,
  SearchFiltersParams
} from '@/types';
import { apiClient } from './client';

export const propertiesApi = {
  async search(params: SearchFiltersParams): Promise<PaginatedResult<PublicPropertySummary>> {
    const query: Record<string, string | number> = {};
    if (params.city) query.city = params.city;
    if (params.state) query.state = params.state;
    if (params.minPrice !== undefined) query.minPrice = params.minPrice;
    if (params.maxPrice !== undefined) query.maxPrice = params.maxPrice;
    if (params.bedrooms !== undefined) query.bedrooms = params.bedrooms;
    if (params.bathrooms !== undefined) query.bathrooms = params.bathrooms;
    if (params.type) query.type = params.type;
    if (params.amenities && params.amenities.length > 0) {
      query.amenities = params.amenities.join(',');
    }
    if (params.q) query.q = params.q;
    if (params.sort) query.sort = params.sort;
    query.page = params.page ?? 1;
    query.limit = params.limit ?? 12;

    const res = await apiClient.get<ApiResponse<PaginatedResult<PublicPropertySummary>>>(
      '/properties',
      { params: query }
    );
    return res.data.data;
  },

  async getFeatured(limit = 6): Promise<{
    items: PublicPropertySummary[];
    selectionStrategy: string;
    schemaNotice: string;
  }> {
    const res = await apiClient.get<
      ApiResponse<{
        items: PublicPropertySummary[];
        selectionStrategy: string;
        schemaNotice: string;
      }>
    >('/properties/featured', { params: { limit } });
    return res.data.data;
  },

  async getDetail(id: string): Promise<PropertyDetailResponse> {
    const res = await apiClient.get<ApiResponse<PropertyDetailResponse>>(`/properties/${id}`);
    return res.data.data;
  }
};

export const listingsApi = {
  async flagListing(listingId: string, reason?: string): Promise<void> {
    await apiClient.post(`/listings/${listingId}/flag`, reason ? { reason } : {});
  }
};

export const favoritesApi = {
  async list(page = 1, limit = 20): Promise<PaginatedResult<FavoritePropertyItem>> {
    const res = await apiClient.get<ApiResponse<PaginatedResult<FavoritePropertyItem>>>(
      '/favorites',
      { params: { page, limit } }
    );
    return res.data.data;
  },

  async add(propertyId: string): Promise<{ id: string; user_id: string; property_id: string }> {
    const res = await apiClient.post<
      ApiResponse<{ favorite: { id: string; user_id: string; property_id: string } }>
    >('/favorites', { propertyId });
    return res.data.data.favorite;
  },

  async remove(propertyId: string): Promise<void> {
    await apiClient.delete(`/favorites/${propertyId}`);
  }
};

export const reviewsApi = {
  async listByProperty(
    propertyId: string,
    page = 1,
    limit = 20
  ): Promise<RatingSummary & PaginatedResult<ReviewItem>> {
    const res = await apiClient.get<ApiResponse<RatingSummary & PaginatedResult<ReviewItem>>>(
      `/properties/${propertyId}/reviews`,
      { params: { page, limit } }
    );
    return res.data.data;
  },

  async create(propertyId: string, input: { rating: number; comment: string | null }) {
    const res = await apiClient.post<ApiResponse<{ review: ReviewItem }>>(
      `/properties/${propertyId}/reviews`,
      input
    );
    return res.data.data.review;
  },

  async update(reviewId: string, input: { rating?: number; comment?: string | null }) {
    const res = await apiClient.patch<ApiResponse<{ review: ReviewItem }>>(
      `/reviews/${reviewId}`,
      input
    );
    return res.data.data.review;
  },

  async remove(reviewId: string): Promise<void> {
    await apiClient.delete(`/reviews/${reviewId}`);
  },

  async flag(reviewId: string): Promise<void> {
    await apiClient.post(`/reviews/${reviewId}/flag`);
  }
};

export const inquiriesApi = {
  async create(propertyId: string, message: string) {
    const res = await apiClient.post<ApiResponse<{ inquiry: InquirySummary }>>('/inquiries', {
      propertyId,
      message
    });
    return res.data.data.inquiry;
  },

  async listBuyer(options?: {
    status?: InquiryStatus;
    page?: number;
    limit?: number;
  }): Promise<PaginatedResult<InquirySummary>> {
    const res = await apiClient.get<ApiResponse<PaginatedResult<InquirySummary>>>(
      '/buyer/inquiries',
      { params: options }
    );
    return res.data.data;
  },

  async getDetail(id: string): Promise<InquiryDetailResponse> {
    const res = await apiClient.get<ApiResponse<InquiryDetailResponse>>(`/inquiries/${id}`);
    return res.data.data;
  },

  async getMessages(inquiryId: string, page = 1, limit = 50): Promise<PaginatedResult<ChatMessage>> {
    const res = await apiClient.get<ApiResponse<PaginatedResult<ChatMessage>>>(
      `/inquiries/${inquiryId}/messages`,
      { params: { page, limit } }
    );
    return res.data.data;
  },

  async sendMessage(inquiryId: string, body: string): Promise<ChatMessage> {
    const res = await apiClient.post<ApiResponse<{ message: ChatMessage }>>(
      `/inquiries/${inquiryId}/messages`,
      { body }
    );
    return res.data.data.message;
  }
};

export const notificationsApi = {
  async list(options?: {
    isRead?: boolean;
    page?: number;
    limit?: number;
  }): Promise<PaginatedResult<NotificationItem>> {
    const params: Record<string, string | number> = {
      page: options?.page ?? 1,
      limit: options?.limit ?? 20
    };
    if (options?.isRead !== undefined) {
      params.isRead = String(options.isRead);
    }
    const res = await apiClient.get<ApiResponse<PaginatedResult<NotificationItem>>>(
      '/notifications',
      { params }
    );
    return res.data.data;
  },

  async getUnreadCount(): Promise<number> {
    const res = await apiClient.get<ApiResponse<{ unreadCount: number }>>(
      '/notifications/unread-count'
    );
    return res.data.data.unreadCount;
  },

  async markRead(id: string): Promise<NotificationItem> {
    const res = await apiClient.patch<ApiResponse<{ notification: NotificationItem }>>(
      `/notifications/${id}/read`
    );
    return res.data.data.notification;
  },

  async markAllRead(): Promise<number> {
    const res = await apiClient.patch<ApiResponse<{ updatedCount: number }>>(
      '/notifications/read-all'
    );
    return res.data.data.updatedCount;
  }
};

export const searchApi = {
  async aiSearch(query: string, page = 1, limit = 12): Promise<AiSearchResult> {
    const res = await apiClient.post<ApiResponse<AiSearchResult>>('/search/ai', {
      query,
      page,
      limit
    });
    return res.data.data;
  },

  async assistantChat(
    message: string,
    history: Array<{ role: 'user' | 'assistant'; content: string }>
  ): Promise<AssistantChatResult> {
    const res = await apiClient.post<ApiResponse<AssistantChatResult>>('/assistant/chat', {
      message,
      history
    });
    return res.data.data;
  }
};
