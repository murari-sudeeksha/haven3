import type {
  ApiResponse,
  InquiryStatus,
  InquirySummary,
  ListingStatus,
  MediaItem,
  PaginatedResult,
  Property,
  ReviewItem
} from '@/types';
import { apiClient } from './client';

export interface SellerPropertySummary extends Property {
  listing_id: string;
  listing_status: ListingStatus;
  published_at: string | null;
  primary_image_url: string | null;
  media_count: number;
}

export interface SellerListingItem {
  id: string;
  property_id: string;
  status: ListingStatus;
  published_at: string | null;
  seller_id: string;
  seller_status: string;
  property_title: string;
  property_city: string | null;
  property_price: number;
  property_type: string;
  image_count: number;
  video_count: number;
}

export interface SellerDashboardStats {
  totalProperties: number;
  publishedListings: number;
  totalInquiries: number;
  totalFavorites: number;
  recentInquiries: Array<{
    id: string;
    property_id: string;
    property_title: string;
    buyer_id: string;
    buyer_name: string;
    buyer_email: string;
    message: string;
    status: string;
    created_at: string;
  }>;
  propertyPerformance: Array<{
    id: string;
    title: string;
    city: string | null;
    price: number;
    listing_id: string;
    listing_status: ListingStatus;
    published_at: string | null;
    inquiry_count: number;
    favorite_count: number;
    image_count: number;
    video_count: number;
  }>;
}

export interface SellerReviewItem extends ReviewItem {
  property_title: string;
  property_city: string | null;
}

export interface SellerPropertyRating {
  property_id: string;
  property_title: string;
  average_rating: number;
  review_count: number;
}

export interface PropertyPayload {
  title: string;
  description?: string | null;
  type: string;
  price: number;
  bedrooms?: number | null;
  bathrooms?: number | null;
  area_sqft?: number | null;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  lat?: number | null;
  lng?: number | null;
  amenities?: string[];
}

export const sellerApi = {
  async getDashboard(): Promise<SellerDashboardStats> {
    const res = await apiClient.get<ApiResponse<SellerDashboardStats>>('/seller/dashboard');
    return res.data.data;
  },

  async listProperties(options?: {
    listingStatus?: ListingStatus;
    page?: number;
    limit?: number;
  }): Promise<PaginatedResult<SellerPropertySummary>> {
    const res = await apiClient.get<ApiResponse<PaginatedResult<SellerPropertySummary>>>(
      '/seller/properties',
      { params: options }
    );
    return res.data.data;
  },

  async getProperty(id: string): Promise<{
    property: Property;
    listing: { id: string; property_id: string; status: ListingStatus; published_at: string | null } | null;
    media: MediaItem[];
  }> {
    const res = await apiClient.get<
      ApiResponse<{
        property: Property;
        listing: { id: string; property_id: string; status: ListingStatus; published_at: string | null } | null;
        media: MediaItem[];
      }>
    >(`/seller/properties/${id}`);
    return res.data.data;
  },

  async createProperty(payload: PropertyPayload) {
    const res = await apiClient.post<
      ApiResponse<{
        property: Property;
        listing: { id: string; property_id: string; status: ListingStatus; published_at: string | null };
      }>
    >('/properties', payload);
    return res.data.data;
  },

  async updateProperty(id: string, payload: Partial<PropertyPayload>) {
    const res = await apiClient.patch<ApiResponse<{ property: Property }>>(
      `/properties/${id}`,
      payload
    );
    return res.data.data.property;
  },

  async deleteProperty(id: string): Promise<void> {
    await apiClient.delete(`/properties/${id}`);
  },

  async uploadMedia(
    propertyId: string,
    files: File[],
    onProgress?: (percent: number) => void
  ): Promise<MediaItem[]> {
    const formData = new FormData();
    for (const file of files) {
      formData.append('files', file);
    }
    const res = await apiClient.post<ApiResponse<{ media: MediaItem[] }>>(
      `/properties/${propertyId}/media`,
      formData,
      {
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress: (evt) => {
          if (onProgress && evt.total) {
            onProgress(Math.round((evt.loaded * 100) / evt.total));
          }
        }
      }
    );
    return res.data.data.media;
  },

  async reorderMedia(propertyId: string, items: Array<{ id: string; order: number }>): Promise<MediaItem[]> {
    const res = await apiClient.patch<ApiResponse<{ media: MediaItem[] }>>(
      `/properties/${propertyId}/media/reorder`,
      { items }
    );
    return res.data.data.media;
  },

  async deleteMedia(mediaId: string): Promise<void> {
    await apiClient.delete(`/media/${mediaId}`);
  },

  async listListings(options?: {
    status?: ListingStatus;
    page?: number;
    limit?: number;
  }): Promise<PaginatedResult<SellerListingItem>> {
    const res = await apiClient.get<ApiResponse<PaginatedResult<SellerListingItem>>>(
      '/seller/listings',
      { params: options }
    );
    return res.data.data;
  },

  async publishListing(listingId: string) {
    const res = await apiClient.patch<ApiResponse<{ listing: { id: string; status: ListingStatus } }>>(
      `/listings/${listingId}/publish`
    );
    return res.data.data.listing;
  },

  async unpublishListing(listingId: string) {
    const res = await apiClient.patch<ApiResponse<{ listing: { id: string; status: ListingStatus } }>>(
      `/listings/${listingId}/unpublish`
    );
    return res.data.data.listing;
  },

  async listInquiries(options?: {
    status?: InquiryStatus;
    page?: number;
    limit?: number;
  }): Promise<PaginatedResult<InquirySummary>> {
    const res = await apiClient.get<ApiResponse<PaginatedResult<InquirySummary>>>(
      '/seller/inquiries',
      { params: options }
    );
    return res.data.data;
  },

  async resolveInquiry(inquiryId: string) {
    const res = await apiClient.patch<ApiResponse<{ inquiry: { id: string; status: InquiryStatus } }>>(
      `/inquiries/${inquiryId}/resolve`
    );
    return res.data.data.inquiry;
  },

  async listReviews(options?: { propertyId?: string; page?: number; limit?: number }): Promise<{
    items: SellerReviewItem[];
    propertyRatings: SellerPropertyRating[];
    pagination: { page: number; limit: number; total: number; totalPages: number };
  }> {
    const res = await apiClient.get<
      ApiResponse<{
        items: SellerReviewItem[];
        propertyRatings: SellerPropertyRating[];
        pagination: { page: number; limit: number; total: number; totalPages: number };
      }>
    >('/seller/reviews', { params: options });
    return res.data.data;
  },

  async geocodeAddress(input: { address: string; city?: string; state?: string }) {
    const res = await apiClient.post<
      ApiResponse<{ lat: number; lng: number; formattedAddress: string; provider: string }>
    >('/integrations/geocode', input);
    return res.data.data;
  },

  async checkoutFeaturedListing(propertyId: string, plan: 'STANDARD_7D' | 'PREMIUM_30D' | 'SPOTLIGHT_90D') {
    const res = await apiClient.post<
      ApiResponse<{
        paymentId: string;
        amount: number;
        currency: string;
        status: string;
        provider: string;
        isMock: boolean;
        schemaNotice: string;
      }>
    >('/integrations/payments/featured-listing', { propertyId, plan });
    return res.data.data;
  }
};
