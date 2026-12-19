import path from 'path';

export const USER_ROLES = ['BUYER', 'SELLER', 'ADMIN'] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const PUBLIC_REGISTRATION_ROLES = ['BUYER', 'SELLER'] as const;
export type PublicRegistrationRole = (typeof PUBLIC_REGISTRATION_ROLES)[number];

export const USER_STATUSES = ['ACTIVE', 'INACTIVE'] as const;
export type UserStatus = (typeof USER_STATUSES)[number];

export const LISTING_STATUSES = ['DRAFT', 'PUBLISHED', 'UNPUBLISHED', 'FLAGGED'] as const;
export type ListingStatus = (typeof LISTING_STATUSES)[number];

export const MEDIA_TYPES = ['IMAGE', 'VIDEO'] as const;
export type MediaType = (typeof MEDIA_TYPES)[number];

export const INQUIRY_STATUSES = ['OPEN', 'RESOLVED'] as const;
export type InquiryStatus = (typeof INQUIRY_STATUSES)[number];

export const REVIEW_STATUSES = ['VISIBLE', 'HIDDEN', 'FLAGGED'] as const;
export type ReviewStatus = (typeof REVIEW_STATUSES)[number];

export const AUTH_CONFIG = {
  BCRYPT_ROUNDS: 10,
  ACCESS_TOKEN_TTL: '15m',
  REFRESH_TOKEN_TTL: '7d',
  REFRESH_TOKEN_TTL_MS: 7 * 24 * 60 * 60 * 1000,
  REFRESH_COOKIE_NAME: 'haven_refresh_token'
} as const;

export const RATE_LIMIT_CONFIG = {
  GENERAL_WINDOW_MS: 15 * 60 * 1000,
  GENERAL_MAX: 120,
  AUTH_WINDOW_MS: 15 * 60 * 1000,
  AUTH_MAX: 15,
  AI_WINDOW_MS: 15 * 60 * 1000,
  AI_MAX: 20
} as const;

export const UPLOAD_CONFIG = {
  ROOT_DIR: path.resolve(process.cwd(), 'uploads'),
  AVATAR_DIR: path.resolve(process.cwd(), 'uploads', 'avatars'),
  PROPERTY_DIR: path.resolve(process.cwd(), 'uploads', 'properties'),
  MAX_IMAGE_BYTES: 5 * 1024 * 1024, // 5 MB
  MAX_VIDEO_BYTES: 50 * 1024 * 1024, // 50 MB
  ALLOWED_IMAGE_MIMES: ['image/jpeg', 'image/png', 'image/webp'] as readonly string[],
  ALLOWED_IMAGE_EXTS: ['.jpg', '.jpeg', '.png', '.webp'] as readonly string[],
  ALLOWED_VIDEO_MIMES: ['video/mp4', 'video/webm'] as readonly string[],
  ALLOWED_VIDEO_EXTS: ['.mp4', '.webm'] as readonly string[]
} as const;

export const PUBLIC_USER_COLUMNS = [
  'id',
  'name',
  'email',
  'role',
  'phone',
  'avatar',
  'status',
  'created_at'
] as const;
