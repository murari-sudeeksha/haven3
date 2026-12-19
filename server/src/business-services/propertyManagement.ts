import type { ListingStatus } from '../config/constants';
import {
  propertyRepository,
  type CreatePropertyData,
  type SellerDashboardStats,
  type SellerPropertySummary,
  type UpdatePropertyData
} from '../data-access/propertyRepository';
import { mediaRepository } from '../data-access/mediaRepository';
import { storageAdapter } from '../integrations/storage/localStorageAdapter';
import type { PaginatedResult } from '../types/api.types';
import type { ListingRow, MediaRow, PropertyRow } from '../types/domain.types';
import { AppError } from '../utils/appError';
import { buildPaginationMeta } from '../utils/pagination';

export const propertyManagement = {
  async createProperty(
    sellerId: string,
    input: Omit<CreatePropertyData, 'sellerId'>
  ): Promise<{ property: PropertyRow; listing: ListingRow }> {
    return propertyRepository.createWithDraftListing({
      ...input,
      sellerId
    });
  },

  async getSellerProperties(
    sellerId: string,
    options: { listingStatus?: ListingStatus; page: number; limit: number }
  ): Promise<PaginatedResult<SellerPropertySummary>> {
    const { items, total } = await propertyRepository.findBySeller(sellerId, options);
    return {
      items,
      pagination: buildPaginationMeta(options.page, options.limit, total)
    };
  },

  async getSellerPropertyById(
    sellerId: string,
    propertyId: string
  ): Promise<{ property: PropertyRow; listing: ListingRow | null; media: MediaRow[] }> {
    const result = await propertyRepository.findByIdWithListing(propertyId);
    if (!result) {
      throw AppError.notFound('Property not found');
    }
    if (result.property.seller_id !== sellerId) {
      throw AppError.forbidden('You do not have permission to access this property');
    }
    const media = await mediaRepository.findByPropertyId(propertyId);
    return {
      property: result.property,
      listing: result.listing,
      media
    };
  },

  async ensureSellerOwnsProperty(sellerId: string, propertyId: string): Promise<PropertyRow> {
    const property = await propertyRepository.findById(propertyId);
    if (!property) {
      throw AppError.notFound('Property not found');
    }
    if (property.seller_id !== sellerId) {
      throw AppError.forbidden('You do not have permission to modify this property');
    }
    return property;
  },

  async updateProperty(
    sellerId: string,
    propertyId: string,
    input: UpdatePropertyData
  ): Promise<PropertyRow> {
    await this.ensureSellerOwnsProperty(sellerId, propertyId);

    const updated = await propertyRepository.update(propertyId, input);
    if (!updated) {
      throw AppError.notFound('Property not found');
    }
    return updated;
  },

  async deleteProperty(sellerId: string, propertyId: string): Promise<void> {
    await this.ensureSellerOwnsProperty(sellerId, propertyId);

    const deletedMedia = await propertyRepository.deleteById(propertyId);
    await Promise.all(deletedMedia.map((m) => storageAdapter.deleteByUrl(m.url)));
  },

  async getSellerDashboard(sellerId: string): Promise<SellerDashboardStats> {
    return propertyRepository.getSellerDashboardStats(sellerId);
  }
};
