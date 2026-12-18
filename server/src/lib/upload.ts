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

/**
 * Chat attachments: the photo types above plus the containers a voice note can
 * arrive in. Audio gets the same size ceiling — a minute of m4a is well under it,
 * and anything longer is a file transfer, not a voice message.
 */
const ALLOWED_CHAT_MIME = /^(image\/(jpe?g|png|webp|heic|heif)|audio\/(m4a|mp4|mpeg|aac|wav|x-m4a|webm|ogg))$/;

export const chatMediaUpload = multer({
  storage,
  limits: { fileSize: 8 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_CHAT_MIME.test(file.mimetype)) {
      cb(ApiError.badRequest('Only images and voice notes can be sent', 'UNSUPPORTED_MEDIA'));
      return;
    }
    cb(null, true);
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
 * Profile videos. Only the containers a phone camera actually produces — mp4
 * (both platforms) and quicktime (iOS). No transcoding happens anywhere, so a
 * container the client cannot play back is a container we must not accept.
 */
const ALLOWED_VIDEO_MIME = /^video\/(mp4|quicktime)$/;

/**
 * Bigger than the photo ceiling because even a short clip dwarfs a still, but
 * not unbounded: `MAX_VIDEO_MS` is the real limit and the client enforces it at
 * the picker. This is the backstop for a client that does not.
 */
export const MAX_VIDEO_BYTES = 50 * 1024 * 1024;

/** A profile video is a moment, not a film. Matches the picker's trim setting. */
export const MAX_VIDEO_MS = 30_000;

export const videoUpload = multer({
  storage,
  limits: { fileSize: MAX_VIDEO_BYTES, files: 2 },
  fileFilter: (_req, file, cb) => {
    // Two parts arrive together: the clip and the still the grid shows for it.
    const ok =
      file.fieldname === 'thumbnail'
        ? ALLOWED_MIME.test(file.mimetype)
        : ALLOWED_VIDEO_MIME.test(file.mimetype);

    if (!ok) {
      cb(ApiError.badRequest('Only MP4 or QuickTime video can be uploaded', 'UNSUPPORTED_MEDIA'));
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
