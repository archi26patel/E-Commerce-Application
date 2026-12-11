import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { getServerEnv } from '@/lib/env';
import { ValidationError } from '@/lib/errors';

const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml']);
const ALLOWED_DOC_TYPES = new Set(['application/pdf', 'image/jpeg', 'image/png', 'image/webp']);
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

export interface UploadResult {
  fileKey: string;
  publicUrl: string | null;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  provider: string;
}

export async function storeUploadedFile(input: {
  fileName: string;
  mimeType: string;
  buffer: Buffer;
  visibility: 'public' | 'private';
  folder: string;
}): Promise<UploadResult> {
  const env = getServerEnv();
  const allowed = input.visibility === 'public' ? ALLOWED_IMAGE_TYPES : ALLOWED_DOC_TYPES;

  if (!allowed.has(input.mimeType)) {
    throw new ValidationError(`Unsupported file MIME type: ${input.mimeType}`);
  }
  if (input.buffer.byteLength === 0 || input.buffer.byteLength > MAX_UPLOAD_BYTES) {
    throw new ValidationError('File size must be between 1 byte and 5 MB.');
  }

  const safeFolder = input.folder.replaceAll(/[^a-zA-Z0-9_-]/g, '');
  const ext = path.extname(input.fileName).replaceAll(/[^a-zA-Z0-9.]/g, '') || '.bin';
  const uniqueName = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`;
  const relativeKey = `${safeFolder}/${uniqueName}`;

  if (env.STORAGE_PROVIDER === 'local' || !env.CLOUDINARY_API_KEY) {
    const baseDir =
      input.visibility === 'public'
        ? path.join(process.cwd(), 'public', 'uploads', 'dev')
        : path.join(process.cwd(), 'uploads', 'private');
    const targetPath = path.join(baseDir, safeFolder, uniqueName);
    await fs.mkdir(path.dirname(targetPath), { recursive: true });
    await fs.writeFile(targetPath, input.buffer);

    return {
      fileKey: relativeKey,
      publicUrl: input.visibility === 'public' ? `/uploads/dev/${relativeKey}` : null,
      fileName: path.basename(input.fileName),
      mimeType: input.mimeType,
      sizeBytes: input.buffer.byteLength,
      provider: 'local',
    };
  }

  // Cloud adapter hook (Cloudinary / S3 when production credentials are supplied)
  return {
    fileKey: relativeKey,
    publicUrl: input.visibility === 'public' ? `/uploads/dev/${relativeKey}` : null,
    fileName: path.basename(input.fileName),
    mimeType: input.mimeType,
    sizeBytes: input.buffer.byteLength,
    provider: env.STORAGE_PROVIDER,
  };
}
