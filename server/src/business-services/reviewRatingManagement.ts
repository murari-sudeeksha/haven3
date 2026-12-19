import { propertyRepository } from '../data-access/propertyRepository';
import { reviewsRepository } from '../data-access/reviewsRepository';
import { AppError } from '../utils/appError';
import { buildPaginationMeta } from '../utils/pagination';

export const reviewRatingManagement = {
  async createReview(
    userId: string,
    propertyId: string,
    input: { rating: number; comment: string | null }
  ) {
    const published = await propertyRepository.findPublishedDetailById(propertyId);
    if (!published) {
      throw AppError.notFound('Published property not found');
    }

    if (published.property.seller_id === userId) {
      throw AppError.forbidden('You cannot review your own property');
    }

    const existing = await reviewsRepository.findByPropertyAndUser(propertyId, userId);
    if (existing) {
      throw AppError.conflict('You have already submitted a review for this property');
    }

    return {
      review: await reviewsRepository.create({
        propertyId,
        userId,
        rating: input.rating,
        comment: input.comment
      }),
      sellerId: published.property.seller_id,
      propertyTitle: published.property.title
    };
  },

  async updateOwnReview(
    userId: string,
    reviewId: string,
    input: { rating?: number; comment?: string | null }
  ) {
    const existing = await reviewsRepository.findById(reviewId);
    if (!existing) {
      throw AppError.notFound('Review not found');
    }
    if (existing.user_id !== userId) {
      throw AppError.forbidden('You do not have permission to edit this review');
    }

    const updated = await reviewsRepository.update(reviewId, input);
    if (!updated) {
      throw AppError.notFound('Review not found');
    }
    return updated;
  },

  async deleteOwnReview(userId: string, reviewId: string): Promise<void> {
    const existing = await reviewsRepository.findById(reviewId);
    if (!existing) {
      throw AppError.notFound('Review not found');
    }
    if (existing.user_id !== userId) {
      throw AppError.forbidden('You do not have permission to delete this review');
    }

    await reviewsRepository.deleteById(reviewId);
  },

  async listVisibleReviews(
    propertyId: string,
    options: { page: number; limit: number }
  ) {
    const published = await propertyRepository.findPublishedDetailById(propertyId);
    if (!published) {
      throw AppError.notFound('Property not found');
    }

    const { items, summary } = await reviewsRepository.getVisibleByProperty(propertyId, options);
    return {
      averageRating: summary.averageRating,
      totalReviews: summary.totalReviews,
      items,
      pagination: buildPaginationMeta(options.page, options.limit, summary.totalReviews)
    };
  },

  async flagReview(reviewId: string) {
    const existing = await reviewsRepository.findById(reviewId);
    if (!existing) {
      throw AppError.notFound('Review not found');
    }

    const updated = await reviewsRepository.updateStatus(reviewId, 'FLAGGED');
    if (!updated) {
      throw AppError.notFound('Review not found');
    }
    return updated;
  },

  async listSellerReviews(
    sellerId: string,
    options: { propertyId?: string; page: number; limit: number }
  ) {
    const { items, total, propertyRatings } = await reviewsRepository.findBySeller(
      sellerId,
      options
    );
    return {
      items,
      propertyRatings,
      pagination: buildPaginationMeta(options.page, options.limit, total)
    };
  }
};
