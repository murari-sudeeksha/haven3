import fs from 'fs/promises';
import path from 'path';
import { UPLOAD_CONFIG } from '../../config/constants';
import { resolveSafeUploadPath } from '../../utils/fileValidation';
import { logger } from '../../utils/logger';
import type { StorageAdapter } from './storageAdapter.interface';

export class LocalStorageAdapter implements StorageAdapter {
  buildPublicUrl(folder: 'avatars' | 'properties', filename: string): string {
    const safeName = path.basename(filename);
    return `/uploads/${folder}/${safeName}`;
  }

  async deleteByUrl(publicUrl: string): Promise<void> {
    if (!publicUrl || !publicUrl.startsWith('/uploads/')) {
      return;
    }

    const relativePath = publicUrl.replace(/^\/uploads\//, '');
    try {
      const targetPath = resolveSafeUploadPath(UPLOAD_CONFIG.ROOT_DIR, relativePath);
      await fs.unlink(targetPath);
    } catch (err) {
      const code = (err as NodeJS.ErrnoException).code;
      if (code !== 'ENOENT') {
        logger.warn('Failed to delete local upload file', { error: err, publicUrl });
      }
    }
  }
}

export const storageAdapter: StorageAdapter = new LocalStorageAdapter();
