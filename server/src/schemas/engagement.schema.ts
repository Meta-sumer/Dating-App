import { z } from 'zod';

import { discoveryModeSchema } from './profile.schema';

/** Starter audit — a batch so the client can submit the whole questionnaire once. */
export const auditAnswerSchema = z.object({
  answers: z
    .array(
      z.object({
        questionId: z.string().uuid(),
        optionId: z.string().uuid(),
      }),
    )
    .min(1)
    .max(50),
});

export const coupleAcceptSchema = z.object({
  // Codes are generated uppercase from an unambiguous alphabet; accept any case
  // and normalise in the service, since these get typed by hand.
  inviteCode: z.string().trim().min(4).max(12),
});

export const subscribeSchema = z.object({
  tier: z.enum(['PLUS', 'PREMIUM']),
  /** Store receipt id. Ignored until billing is wired — see subscription.service. */
  externalRef: z.string().trim().max(120).optional(),
});

export const insightQuerySchema = z.object({
  mode: discoveryModeSchema.optional(),
});

export const notificationListSchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(50),
});
