import type {
  InquiryStatus,
  ListingStatus,
  MediaType,
  ReviewStatus,
  UserRole,
  UserStatus
} from '../config/constants';

export interface UserRow {
  id: string;
  name: string;
  email: string;
  password_hash: string;
  role: UserRole;
  phone: string | null;
  avatar: string | null;
  status: UserStatus;
  created_at: Date;
}

export interface PropertyRow {
  id: string;
  seller_id: string;
  title: string;
  description: string | null;
  type: string;
  price: string;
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
  created_at: Date;
}

export interface ListingRow {
  id: string;
  property_id: string;
  status: ListingStatus;
  published_at: Date | null;
}

export interface MediaRow {
  id: string;
  property_id: string;
  url: string;
  type: MediaType;
  order: number;
}

export interface InquiryRow {
  id: string;
  property_id: string;
  buyer_id: string;
  seller_id: string;
  message: string;
  status: InquiryStatus;
  created_at: Date;
}

export interface ChatMessageRow {
  id: string;
  inquiry_id: string;
  sender_id: string;
  body: string;
  created_at: Date;
}

export interface FavoriteRow {
  id: string;
  user_id: string;
  property_id: string;
}

export interface ReviewRow {
  id: string;
  property_id: string;
  user_id: string;
  rating: number;
  comment: string | null;
  status: ReviewStatus;
}

export interface NotificationRow {
  id: string;
  user_id: string;
  type: string;
  message: string;
  channel: string;
  is_read: boolean;
  created_at: Date;
}
