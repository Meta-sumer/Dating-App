import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

import type { Request } from 'express';
import multer from 'multer';

import { env } from '../env';
import { ApiError } from './errors';

export const UPLOAD_DIR = path.resolve('uploads');

fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const ALLOWED_MIME = /^image\/(jpe?g|png|webp|heic|heif)$/;

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
  filename: (_req, file, cb) => {
    // Never trust the client's filename — it decides where the bytes land.
    const ext = path.extname(file.originalname).toLowerCase().slice(0, 6) || '.jpg';
    cb(null, `${crypto.randomUUID()}${ext}`);
  },
});

export const photoUpload = multer({
  storage,
  limits: { fileSize: 8 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIME.test(file.mimetype)) {
      cb(ApiError.badRequest('Only JPEG, PNG, WebP or HEIC images are allowed', 'UNSUPPORTED_MEDIA'));
      return;
    }
    cb(null, true);
  },
});

/**
 * Local disk is a development convenience. For production set STORAGE_DRIVER=s3
 * and implement the branch below — object storage is required once you run more
 * than one instance, since disk is per-container.
 */
export function publicUrlFor(req: Request, filename: string): string {
  if (env.STORAGE_DRIVER === 's3') {
    throw new ApiError(
      501,
      'STORAGE_NOT_IMPLEMENTED',
      'S3 uploads are not wired up yet — see server/src/lib/upload.ts',
    );
  }

  const host = req.get('host') ?? `localhost:${env.PORT}`;
  return `${req.protocol}://${host}/uploads/${filename}`;
}
