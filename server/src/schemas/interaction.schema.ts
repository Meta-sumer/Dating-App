import { z } from 'zod';

export const uuidParamSchema = (key: string) => z.object({ [key]: z.string().uuid() });

export const discoveryQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(30).default(10),
});

/** A slot in "Your Daily 10", 0-based. */
export const dailyPositionParamSchema = z.object({
  position: z.coerce.number().int().min(0).max(50),
});

export const swipeSchema = z.object({
  targetUserId: z.string().uuid(),
  action: z.enum(['LIKE', 'PASS', 'SUPERLIKE']),
});

export const cursorPageSchema = z.object({
  /** ISO timestamp of the oldest row already held by the client. */
  before: z
    .string()
    .datetime()
    .optional()
    .transform((v) => (v ? new Date(v) : undefined)),
  limit: z.coerce.number().int().min(1).max(50).default(30),
});

export const sendMessageSchema = z.object({
  body: z.string().trim().min(1).max(2000),
});

export const reportSchema = z.object({
  reportedUserId: z.string().uuid(),
  reason: z.enum([
    'FAKE_PROFILE',
    'INAPPROPRIATE_PHOTOS',
    'HARASSMENT',
    'SPAM',
    'UNDERAGE',
    'OTHER',
  ]),
  details: z.string().trim().max(1000).optional(),
});

export const blockSchema = z.object({
  targetUserId: z.string().uuid(),
});
