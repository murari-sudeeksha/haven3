import crypto from 'crypto';
import path from 'path';
import { UPLOAD_CONFIG, type MediaType } from '../config/constants';

export function detectAllowedMediaType(mimeType: string, originalName: string): MediaType | null {
  const normalizedMime = mimeType.toLowerCase();
  const ext = path.extname(originalName).toLowerCase();

  if (
    UPLOAD_CONFIG.ALLOWED_IMAGE_MIMES.includes(normalizedMime) &&
    UPLOAD_CONFIG.ALLOWED_IMAGE_EXTS.includes(ext)
  ) {
    return 'IMAGE';
  }

  if (
    UPLOAD_CONFIG.ALLOWED_VIDEO_MIMES.includes(normalizedMime) &&
    UPLOAD_CONFIG.ALLOWED_VIDEO_EXTS.includes(ext)
  ) {
    return 'VIDEO';
  }

  return null;
}

export function isAllowedImage(mimeType: string, originalName: string): boolean {
  return detectAllowedMediaType(mimeType, originalName) === 'IMAGE';
}

export function buildSafeFilename(originalName: string): string {
  const ext = path.extname(originalName).toLowerCase().replace(/[^a-z0-9.]/g, '');
  return `${crypto.randomUUID()}${ext}`;
}

export function resolveSafeUploadPath(rootDir: string, relativeOrFilePath: string): string {
  const resolvedRoot = path.resolve(rootDir);
  const candidate = path.resolve(resolvedRoot, relativeOrFilePath);

  if (!candidate.startsWith(resolvedRoot + path.sep) && candidate !== resolvedRoot) {
    throw new Error('Unsafe file path outside upload root');
  }

  return candidate;
}
