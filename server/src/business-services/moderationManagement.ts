import type { ListingStatus, ReviewStatus } from '../config/constants';
import { listingsRepository } from '../data-access/listingsRepository';
import { propertyRepository } from '../data-access/propertyRepository';
import { reviewsRepository } from '../data-access/reviewsRepository';
import { storageAdapter } from '../integrations/storage/localStorageAdapter';
import { AppError } from '../utils/appError';
import { buildPaginationMeta } from '../utils/pagination';

export const moderationManagement = {
  async listAllListings(options: {
    status?: ListingStatus;
    search?: string;
    page: number;
    limit: number;
  }) {
    const { items, total } = await listingsRepository.findAllAdmin(options);
    return {
      items,
      pagination: buildPaginationMeta(options.page, options.limit, total)
    };
  },

  async listFlaggedListings(options: { page: number; limit: number }) {
    return this.listAllListings({
      status: 'FLAGGED',
      page: options.page,
      limit: options.limit
    });
  },

  async getListingDetails(listingId: string) {
    const listing = await listingsRepository.findByIdWithProperty(listingId);
    if (!listing) {
      throw AppError.notFound('Listing not found');
    }
    return listing;
  },

  async setListingStatus(listingId: string, status: ListingStatus) {
    const existing = await listingsRepository.findByIdWithProperty(listingId);
    if (!existing) {
      throw AppError.notFound('Listing not found');
    }
    const updated = await listingsRepository.updateStatus(
      listingId,
      status,
      status === 'PUBLISHED'
    );
    if (!updated) {
      throw AppError.notFound('Listing not found');
    }
    return {
      listing: updated,
      sellerId: existing.seller_id,
      propertyTitle: existing.property_title
    };
  },

  async forceUnpublishListing(listingId: string) {
    return this.setListingStatus(listingId, 'UNPUBLISHED');
  },

  async approveFlaggedListing(listingId: string) {
    return this.setListingStatus(listingId, 'PUBLISHED');
  },

  async deleteProperty(propertyId: string): Promise<void> {
    const existing = await propertyRepository.findById(propertyId);
    if (!existing) {
      throw AppError.notFound('Property not found');
    }
    const removedMedia = await propertyRepository.deleteById(propertyId);
    await Promise.all(removedMedia.map((m) => storageAdapter.deleteByUrl(m.url)));
  },

  async listAllReviews(options: {
    status?: ReviewStatus;
    search?: string;
    page: number;
    limit: number;
  }) {
    const { items, total } = await reviewsRepository.findAllAdmin(options);
    return {
      items,
      pagination: buildPaginationMeta(options.page, options.limit, total)
    };
  },

  async listFlaggedReviews(options: { page: number; limit: number }) {
    return this.listAllReviews({
      status: 'FLAGGED',
      page: options.page,
      limit: options.limit
    });
  },

  async setReviewStatus(reviewId: string, status: ReviewStatus) {
    const existing = await reviewsRepository.findById(reviewId);
    if (!existing) {
      throw AppError.notFound('Review not found');
    }
    const updated = await reviewsRepository.updateStatus(reviewId, status);
    if (!updated) {
      throw AppError.notFound('Review not found');
    }
    return updated;
  },

  async deleteReview(reviewId: string): Promise<void> {
    const deleted = await reviewsRepository.deleteById(reviewId);
    if (!deleted) {
      throw AppError.notFound('Review not found');
    }
  }
};
