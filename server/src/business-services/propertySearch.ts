import { mediaRepository } from '../data-access/mediaRepository';
import {
  propertyRepository,
  type PublicPropertySearchFilters,
  type PublicPropertySummary
} from '../data-access/propertyRepository';
import { reviewsRepository } from '../data-access/reviewsRepository';
import { analyticsTracker } from '../integrations/analytics/inMemoryAnalyticsTracker';
import type { PaginatedResult } from '../types/api.types';
import { AppError } from '../utils/appError';
import { buildPaginationMeta } from '../utils/pagination';

export const propertySearch = {
  async searchPublished(
    filters: PublicPropertySearchFilters
  ): Promise<PaginatedResult<PublicPropertySummary>> {
    if (
      filters.minPrice !== undefined &&
      filters.maxPrice !== undefined &&
      filters.minPrice > filters.maxPrice
    ) {
      throw AppError.badRequest('minPrice cannot be greater than maxPrice');
    }

    const searchTerm = filters.q ?? filters.city ?? filters.type;
    analyticsTracker.recordSearch(searchTerm);

    const { items, total } = await propertyRepository.searchPublished(filters);
    return {
      items,
      pagination: buildPaginationMeta(filters.page, filters.limit, total)
    };
  },

  async getPublishedPropertyDetail(propertyId: string) {
    const detail = await propertyRepository.findPublishedDetailById(propertyId);
    if (!detail) {
      throw AppError.notFound('Property not found');
    }

    analyticsTracker.recordPropertyView(propertyId);

    const [media, reviewData] = await Promise.all([
      mediaRepository.findByPropertyId(propertyId),
      reviewsRepository.getVisibleByProperty(propertyId, { page: 1, limit: 20 })
    ]);

    return {
      property: detail.property,
      listing: detail.listing,
      seller: detail.seller,
      location: {
        address: detail.property.address,
        city: detail.property.city,
        state: detail.property.state,
        lat: detail.property.lat,
        lng: detail.property.lng
      },
      amenities: detail.property.amenities ?? [],
      media,
      images: media.filter((m) => m.type === 'IMAGE'),
      videos: media.filter((m) => m.type === 'VIDEO'),
      ratingSummary: reviewData.summary,
      reviews: reviewData.items
    };
  },

  async getFeaturedProperties(limit: number) {
    const items = await propertyRepository.findFeaturedPublished(limit);
    return {
      items,
      selectionStrategy: 'ENGAGEMENT_FALLBACK',
      schemaNotice:
        'The existing schema does not include an is_featured column on properties/listings. Results are ranked from PUBLISHED listings owned by ACTIVE sellers using real average rating, favorites count, and publish recency.'
    };
  }
};
