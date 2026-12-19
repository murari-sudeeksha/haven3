import type { ListingStatus, UserRole } from '../config/constants';
import {
  listingsRepository,
  type ListingWithProperty
} from '../data-access/listingsRepository';
import { mediaRepository } from '../data-access/mediaRepository';
import type { PaginatedResult } from '../types/api.types';
import type { ListingRow } from '../types/domain.types';
import { AppError } from '../utils/appError';
import { buildPaginationMeta } from '../utils/pagination';

export const listingManagement = {
  async listSellerListings(
    sellerId: string,
    options: { status?: ListingStatus; page: number; limit: number }
  ): Promise<PaginatedResult<ListingWithProperty>> {
    const { items, total } = await listingsRepository.findBySeller(sellerId, options);
    return {
      items,
      pagination: buildPaginationMeta(options.page, options.limit, total)
    };
  },

  async getListingDetails(
    listingId: string,
    actor: { id: string; role: UserRole }
  ): Promise<ListingWithProperty> {
    const listing = await listingsRepository.findByIdWithProperty(listingId);
    if (!listing) {
      throw AppError.notFound('Listing not found');
    }
    if (actor.role !== 'ADMIN' && listing.seller_id !== actor.id) {
      throw AppError.forbidden('You do not have permission to view this listing');
    }
    return listing;
  },

  async publishListing(sellerId: string, listingId: string): Promise<ListingRow> {
    const listing = await listingsRepository.findByIdWithProperty(listingId);
    if (!listing) {
      throw AppError.notFound('Listing not found');
    }
    if (listing.seller_id !== sellerId) {
      throw AppError.forbidden('You do not have permission to publish this listing');
    }
    if (listing.status === 'FLAGGED') {
      throw AppError.forbidden(
        'Flagged listings cannot be published until reviewed by an administrator'
      );
    }

    const imageCount = await mediaRepository.countImagesByPropertyId(listing.property_id);
    if (imageCount < 1) {
      throw AppError.badRequest(
        'A listing cannot be published without at least one IMAGE uploaded'
      );
    }

    const updated = await listingsRepository.updateStatus(listingId, 'PUBLISHED', true);
    if (!updated) {
      throw AppError.notFound('Listing not found');
    }
    return updated;
  },

  async unpublishListing(sellerId: string, listingId: string): Promise<ListingRow> {
    const listing = await listingsRepository.findByIdWithProperty(listingId);
    if (!listing) {
      throw AppError.notFound('Listing not found');
    }
    if (listing.seller_id !== sellerId) {
      throw AppError.forbidden('You do not have permission to unpublish this listing');
    }

    const updated = await listingsRepository.updateStatus(listingId, 'UNPUBLISHED', false);
    if (!updated) {
      throw AppError.notFound('Listing not found');
    }
    return updated;
  },

  async flagListing(listingId: string): Promise<ListingRow> {
    const listing = await listingsRepository.findByIdWithProperty(listingId);
    if (!listing) {
      throw AppError.notFound('Listing not found');
    }

    const updated = await listingsRepository.updateStatus(listingId, 'FLAGGED', false);
    if (!updated) {
      throw AppError.notFound('Listing not found');
    }
    return updated;
  }
};
