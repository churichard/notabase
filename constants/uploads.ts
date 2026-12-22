// Keep in sync with the bucket limits in scripts/storage-setup.sql
export const MAX_IMAGE_SIZE = 20 * 1024 * 1024; // 20 MB

// SVG is left out because it can contain scripts
export const UPLOADABLE_IMAGE_TYPES: readonly string[] = [
  'image/apng',
  'image/avif',
  'image/bmp',
  'image/gif',
  'image/heic',
  'image/heif',
  'image/jpeg',
  'image/png',
  'image/tiff',
  'image/vnd.microsoft.icon',
  'image/webp',
  'image/x-icon',
];
