import { listingManagement } from '../business-services/listingManagement';
import {
  mediaManagement,
  type UploadedMediaFile
} from '../business-services/mediaManagement';
import { propertyManagement } from '../business-services/propertyManagement';
import { reviewRatingManagement } from '../business-services/reviewRatingManagement';
import type { ListingStatus, UserRole } from '../config/constants';
import type { CreatePropertyData, UpdatePropertyData } from '../data-access/propertyRepository';
import { logger } from '../utils/logger';
import { notificationService } from './notificationService';

export const propertyService = {
  async createProperty(sellerId: string, input: Omit<CreatePropertyData, 'sellerId'>) {
    return propertyManagement.createProperty(sellerId, input);
  },

  async getSellerProperties(
    sellerId: string,
    options: { listingStatus?: ListingStatus; page: number; limit: number }
  ) {
    return propertyManagement.getSellerProperties(sellerId, options);
  },

  async getSellerPropertyById(sellerId: string, propertyId: string) {
    return propertyManagement.getSellerPropertyById(sellerId, propertyId);
  },

  async updateProperty(sellerId: string, propertyId: string, input: UpdatePropertyData) {
    return propertyManagement.updateProperty(sellerId, propertyId, input);
  },

  async deleteProperty(sellerId: string, propertyId: string) {
    return propertyManagement.deleteProperty(sellerId, propertyId);
  },

  async getSellerDashboard(sellerId: string) {
    return propertyManagement.getSellerDashboard(sellerId);
  },

  async listSellerListings(
    sellerId: string,
    options: { status?: ListingStatus; page: number; limit: number }
  ) {
    return listingManagement.listSellerListings(sellerId, options);
  },

  async getListingDetails(listingId: string, actor: { id: string; role: UserRole }) {
    return listingManagement.getListingDetails(listingId, actor);
  },

  async publishListing(sellerId: string, listingId: string) {
    const listing = await listingManagement.publishListing(sellerId, listingId);
    try {
      const detail = await listingManagement.getListingDetails(listingId, {
        id: sellerId,
        role: 'SELLER'
      });
      await notificationService.notifyListingPublished(sellerId, detail.property_title);
    } catch (err) {
      logger.warn('Failed to create LISTING_PUBLISHED notification', { error: err, listingId });
    }
    return listing;
  },

  async unpublishListing(sellerId: string, listingId: string) {
    return listingManagement.unpublishListing(sellerId, listingId);
  },

  async flagListing(listingId: string) {
    return listingManagement.flagListing(listingId);
  },

  async listPropertyMedia(propertyId: string, actor?: { id: string; role: UserRole }) {
    return mediaManagement.listPropertyMedia(propertyId, actor);
  },

  async uploadPropertyMedia(
    sellerId: string,
    propertyId: string,
    files: UploadedMediaFile[]
  ) {
    return mediaManagement.addUploadedMedia(sellerId, propertyId, files);
  },

  async reorderPropertyMedia(
    sellerId: string,
    propertyId: string,
    items: Array<{ id: string; order: number }>
  ) {
    return mediaManagement.reorderMedia(sellerId, propertyId, items);
  },

  async deleteMedia(mediaId: string, actor: { id: string; role: UserRole }) {
    return mediaManagement.deleteMedia(mediaId, actor);
  },

  async createReview(
    userId: string,
    propertyId: string,
    input: { rating: number; comment: string | null }
  ) {
    const result = await reviewRatingManagement.createReview(userId, propertyId, input);
    try {
      await notificationService.notifyNewReview(
        result.sellerId,
        result.propertyTitle,
        input.rating
      );
    } catch (err) {
      logger.warn('Failed to create NEW_REVIEW notification', { error: err, propertyId });
    }
    return result;
  },

  async updateOwnReview(
    userId: string,
    reviewId: string,
    input: { rating?: number; comment?: string | null }
  ) {
    return reviewRatingManagement.updateOwnReview(userId, reviewId, input);
  },

  async deleteOwnReview(userId: string, reviewId: string) {
    return reviewRatingManagement.deleteOwnReview(userId, reviewId);
  },

  async listVisibleReviews(propertyId: string, options: { page: number; limit: number }) {
    return reviewRatingManagement.listVisibleReviews(propertyId, options);
  },

  async flagReview(reviewId: string) {
    return reviewRatingManagement.flagReview(reviewId);
  },

  async listSellerReviews(
    sellerId: string,
    options: { propertyId?: string; page: number; limit: number }
  ) {
    return reviewRatingManagement.listSellerReviews(sellerId, options);
  }
};
