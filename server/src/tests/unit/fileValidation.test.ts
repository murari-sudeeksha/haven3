import path from 'path';
import { describe, expect, it } from 'vitest';
import {
  buildSafeFilename,
  detectAllowedMediaType,
  isAllowedImage,
  resolveSafeUploadPath
} from '../../utils/fileValidation';

describe('File validation utilities', () => {
  it('accepts valid images and videos with matching MIME and extension', () => {
    expect(detectAllowedMediaType('image/jpeg', 'living-room.jpg')).toBe('IMAGE');
    expect(detectAllowedMediaType('image/png', 'kitchen.png')).toBe('IMAGE');
    expect(detectAllowedMediaType('image/webp', 'villa.webp')).toBe('IMAGE');
    expect(detectAllowedMediaType('video/mp4', 'tour.mp4')).toBe('VIDEO');
    expect(isAllowedImage('image/png', 'avatar.png')).toBe(true);
  });

  it('rejects mismatched MIME/extension or executable files', () => {
    expect(detectAllowedMediaType('image/png', 'evil.exe')).toBeNull();
    expect(detectAllowedMediaType('application/javascript', 'script.jpg')).toBeNull();
    expect(isAllowedImage('video/mp4', 'clip.mp4')).toBe(false);
  });

  it('generates safe UUID filenames preserving extension', () => {
    const name = buildSafeFilename('../../etc/passwd.png');
    expect(name).toMatch(/^[0-9a-f-]{36}\.png$/);
    expect(name).not.toContain('..');
  });

  it('blocks path traversal outside the upload root', () => {
    const root = path.resolve(process.cwd(), 'uploads');
    expect(() => resolveSafeUploadPath(root, '../../secret.env')).toThrow();
    expect(resolveSafeUploadPath(root, 'avatars/abc.png')).toBe(
      path.join(root, 'avatars', 'abc.png')
    );
  });
});
