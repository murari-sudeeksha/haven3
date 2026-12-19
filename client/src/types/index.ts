export type UserRole = 'BUYER' | 'SELLER' | 'ADMIN';
export type UserStatus = 'ACTIVE' | 'INACTIVE';
export type ListingStatus = 'DRAFT' | 'PUBLISHED' | 'UNPUBLISHED' | 'FLAGGED';
export type MediaType = 'IMAGE' | 'VIDEO';
export type InquiryStatus = 'OPEN' | 'RESOLVED';
export type ReviewStatus = 'VISIBLE' | 'HIDDEN' | 'FLAGGED';

export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
}

export interface ApiErrorDetail {
  field?: string;
  message: string;
}

export interface ApiErrorResponse {
  success: false;
  message: string;
  errors: ApiErrorDetail[];
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface PaginatedResult<T> {
  items: T[];
  pagination: PaginationMeta;
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  phone: string | null;
  avatar: string | null;
  status: UserStatus;
  created_at: string;
}

export interface AuthPayload {
  user: User;
  accessToken: string;
}

export interface Property {
  id: string;
  seller_id: string;
  title: string;
  description: string | null;
  type: string;
  price: string | number;
  bedrooms: number | null;
  bathrooms: number | null;
  area_sqft: number | null;
  address: string | null;
  city: string | null;
  state: string | null;
  lat: number | null;
  lng: number | null;
  amenities: string[] | null;
  status: string;
  created_at: string;
}

export interface PublicPropertySummary extends Property {
  listing_id: string;
  listing_status: ListingStatus;
  published_at: string | null;
  primary_image_url: string | null;
  image_count: number;
  video_count: number;
  average_rating: number;
  review_count: number;
  seller_name: string;
  seller_avatar: string | null;
}

export interface MediaItem {
  id: string;
  property_id: string;
  url: string;
  type: MediaType;
  order: number;
}

export interface ReviewItem {
  id: string;
  property_id: string;
  user_id: string;
  rating: number;
  comment: string | null;
  status: ReviewStatus;
  reviewer_name: string;
  reviewer_avatar: string | null;
}

export interface RatingSummary {
  averageRating: number;
  totalReviews: number;
}

export interface PropertyDetailResponse {
  property: Property;
  listing: {
    id: string;
    property_id: string;
    status: ListingStatus;
    published_at: string | null;
  };
  seller: {
    id: string;
    name: string;
    phone: string | null;
    avatar: string | null;
  };
  location: {
    address: string | null;
    city: string | null;
    state: string | null;
    lat: number | null;
    lng: number | null;
  };
  amenities: string[];
  media: MediaItem[];
  images: MediaItem[];
  videos: MediaItem[];
  ratingSummary: RatingSummary;
  reviews: ReviewItem[];
}

export interface FavoritePropertyItem {
  favorite_id: string;
  user_id: string;
  property_id: string;
  property: Property;
  listing_status: string;
  seller_status: string;
  primary_image_url: string | null;
}

export interface InquirySummary {
  id: string;
  property_id: string;
  buyer_id: string;
  seller_id: string;
  message: string;
  status: InquiryStatus;
  created_at: string;
  property_title: string;
  property_city: string | null;
  property_price: number;
  property_type: string;
  buyer_name: string;
  buyer_email: string;
  buyer_avatar: string | null;
  seller_name: string;
  seller_email: string;
  seller_avatar: string | null;
  message_count: number;
  last_message_at: string | null;
}

export interface ChatMessage {
  id: string;
  inquiry_id: string;
  sender_id: string;
  body: string;
  created_at: string;
}

export interface InquiryDetailResponse {
  inquiry: {
    id: string;
    property_id: string;
    buyer_id: string;
    seller_id: string;
    message: string;
    status: InquiryStatus;
    created_at: string;
  };
  property: {
    id: string;
    title: string;
    city: string | null;
    state: string | null;
    price: number;
    type: string;
    address: string | null;
  };
  buyer: { id: string; name: string; email: string; phone: string | null; avatar: string | null };
  seller: { id: string; name: string; email: string; phone: string | null; avatar: string | null };
  messages: ChatMessage[];
  messagesPagination: PaginationMeta;
}

export interface NotificationItem {
  id: string;
  user_id: string;
  type: string;
  message: string;
  channel: string;
  is_read: boolean;
  created_at: string;
}

export interface BuyerDashboardStats {
  totalFavorites: number;
  openInquiries: number;
  unreadNotifications: number;
  recentNotifications: Array<{
    id: string;
    type: string;
    message: string;
    channel: string;
    is_read: boolean;
    created_at: string;
  }>;
}

export interface SearchFiltersParams {
  city?: string;
  state?: string;
  minPrice?: number;
  maxPrice?: number;
  bedrooms?: number;
  bathrooms?: number;
  type?: string;
  amenities?: string[];
  q?: string;
  sort?: 'newest' | 'price_asc' | 'price_desc';
  page?: number;
  limit?: number;
}

export interface AiSearchResult {
  summary: string;
  filters: Record<string, unknown>;
  results: PublicPropertySummary[];
  pagination: PaginationMeta;
  usedFallback: boolean;
  fallbackReason?: string;
}

export interface AssistantChatResult {
  reply: string;
  intent: string;
  suggestedProperties: PublicPropertySummary[];
  usedFallback: boolean;
  fallbackReason?: string;
}
