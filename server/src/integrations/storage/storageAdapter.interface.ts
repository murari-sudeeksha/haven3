export interface StoredFileInfo {
  filename: string;
  url: string;
  mimeType: string;
  sizeBytes: number;
}

export interface StorageAdapter {
  buildPublicUrl(folder: 'avatars' | 'properties', filename: string): string;
  deleteByUrl(publicUrl: string): Promise<void>;
}
