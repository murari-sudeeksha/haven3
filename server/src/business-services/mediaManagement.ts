import type { MediaType, UserRole } from '../config/constants';
import { mediaRepository } from '../data-access/mediaRepository';
import { propertyRepository } from '../data-access/propertyRepository';
import { userRepository } from '../data-access/userRepository';
import { storageAdapter } from '../integrations/storage/localStorageAdapter';
import type { MediaRow } from '../types/domain.types';
import { AppError } from '../utils/appError';
import { propertyManagement } from './propertyManagement';

export interface UploadedMediaFile {
  filename: string;
  mediaType: MediaType;
}

export const mediaManagement = {
  async listPropertyMedia(
    propertyId: string,
    actor?: { id: string; role: UserRole }
  ): Promise<MediaRow[]> {
    const result = await propertyRepository.findByIdWithListing(propertyId);
    if (!result) {
      throw AppError.notFound('Property not found');
    }

    const isOwner = actor !== undefined && result.property.seller_id === actor.id;
    const isAdmin = actor !== undefined && actor.role === 'ADMIN';

    if (!isOwner && !isAdmin) {
      // Public access requires PUBLISHED listing and ACTIVE seller.
      if (result.listing?.status !== 'PUBLISHED') {
        throw AppError.notFound('Property not found');
      }
      const seller = await userRepository.findById(result.property.seller_id);
      if (!seller || seller.status !== 'ACTIVE') {
        throw AppError.notFound('Property not found');
      }
    }

    return mediaRepository.findByPropertyId(propertyId);
  },

  async addUploadedMedia(
    sellerId: string,
    propertyId: string,
    files: UploadedMediaFile[]
  ): Promise<MediaRow[]> {
    if (files.length === 0) {
      throw AppError.badRequest('At least one image or video file is required');
    }

    try {
      await propertyManagement.ensureSellerOwnsProperty(sellerId, propertyId);
    } catch (err) {
      // Clean up files written by Multer before ownership failed.
      await Promise.all(
        files.map((f) =>
          storageAdapter.deleteByUrl(storageAdapter.buildPublicUrl('properties', f.filename))
        )
      );
      throw err;
    }

    const startOrder = await mediaRepository.getNextOrder(propertyId);
    const items = files.map((file, idx) => ({
      propertyId,
      url: storageAdapter.buildPublicUrl('properties', file.filename),
      type: file.mediaType,
      order: startOrder + idx
    }));

    return mediaRepository.createMany(items);
  },

  async reorderMedia(
    sellerId: string,
    propertyId: string,
    items: Array<{ id: string; order: number }>
  ): Promise<MediaRow[]> {
    await propertyManagement.ensureSellerOwnsProperty(sellerId, propertyId);

    const existing = await mediaRepository.findByPropertyId(propertyId);
    const existingIds = new Set(existing.map((m) => m.id));

    for (const item of items) {
      if (!existingIds.has(item.id)) {
        throw AppError.badRequest(
          `Media item ${item.id} does not belong to property ${propertyId}`
        );
      }
    }

    return mediaRepository.reorder(propertyId, items);
  },

  async deleteMedia(
    mediaId: string,
    actor: { id: string; role: UserRole }
  ): Promise<void> {
    const media = await mediaRepository.findByIdWithOwner(mediaId);
    if (!media) {
      throw AppError.notFound('Media item not found');
    }
    if (actor.role !== 'ADMIN' && media.seller_id !== actor.id) {
      throw AppError.forbidden('You do not have permission to delete this media item');
    }

    await mediaRepository.deleteById(mediaId);
    await storageAdapter.deleteByUrl(media.url);
  }
};
