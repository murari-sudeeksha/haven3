import fs from 'fs';
import multer from 'multer';
import { UPLOAD_CONFIG } from '../../config/constants';
import { AppError } from '../../utils/appError';
import {
  buildSafeFilename,
  detectAllowedMediaType,
  isAllowedImage
} from '../../utils/fileValidation';

function ensureDir(dir: string): void {
  fs.mkdirSync(dir, { recursive: true });
}

const avatarStorage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    ensureDir(UPLOAD_CONFIG.AVATAR_DIR);
    cb(null, UPLOAD_CONFIG.AVATAR_DIR);
  },
  filename: (_req, file, cb) => {
    cb(null, buildSafeFilename(file.originalname));
  }
});

const propertyMediaStorage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    ensureDir(UPLOAD_CONFIG.PROPERTY_DIR);
    cb(null, UPLOAD_CONFIG.PROPERTY_DIR);
  },
  filename: (_req, file, cb) => {
    cb(null, buildSafeFilename(file.originalname));
  }
});

export const uploadAvatarMiddleware = multer({
  storage: avatarStorage,
  limits: {
    fileSize: UPLOAD_CONFIG.MAX_IMAGE_BYTES,
    files: 1
  },
  fileFilter: (_req, file, cb) => {
    if (!isAllowedImage(file.mimetype, file.originalname)) {
      cb(
        AppError.badRequest('Invalid avatar file. Allowed formats: JPEG, PNG, WebP.')
      );
      return;
    }
    cb(null, true);
  }
});

export const uploadPropertyMediaMiddleware = multer({
  storage: propertyMediaStorage,
  limits: {
    // Upper bound covers video files; IMAGE files are additionally capped at MAX_IMAGE_BYTES in the handler.
    fileSize: UPLOAD_CONFIG.MAX_VIDEO_BYTES,
    files: 15
  },
  fileFilter: (_req, file, cb) => {
    const mediaType = detectAllowedMediaType(file.mimetype, file.originalname);
    if (!mediaType) {
      cb(
        AppError.badRequest(
          'Invalid media file. Allowed images: JPEG, PNG, WebP. Allowed videos: MP4, WebM.'
        )
      );
      return;
    }
    cb(null, true);
  }
});
