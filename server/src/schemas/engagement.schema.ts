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

export const karmaUnlockSchema = z
  .object({
    kind: z.enum([
      'PROFILE_REVEAL',
      'INSIGHT',
      'FRICTION_REPORT',
      'COMPATIBILITY_REPORT',
      'RECENT_INTEREST',
    ]),
    /**
     * The other user for a reveal, the match for a report. Omitted for
     * RECENT_INTEREST: its subject is a time window, and the server derives
     * which one — a client that could name the window could buy a cheap old one
     * and have it cover likes it was never sold.
     */
    subjectId: z.string().uuid().optional(),
  })
  .refine((v) => v.kind === 'RECENT_INTEREST' || v.subjectId !== undefined, {
    message: 'subjectId is required for this unlock kind',
    path: ['subjectId'],
  });

export const karmaPackSchema = z.object({
  packId: z.string().trim().min(1).max(40),
});

/**
 * Details for a partner who has not joined. Every field is optional so the
 * onboarding step can save as it goes; `null` clears one that was set.
 */
export const couplePartnerSchema = z.object({
  partnerName: z.string().trim().min(1).max(50).nullable().optional(),
  partnerDateOfBirth: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Expected YYYY-MM-DD')
    .nullable()
    .optional(),
  /** Minutes past midnight, local to the birth place. */
  partnerBirthTimeMinutes: z.number().int().min(0).max(1439).nullable().optional(),
  partnerBirthPlace: z.string().trim().min(1).max(120).nullable().optional(),
  partnerBirthLatitude: z.number().min(-90).max(90).nullable().optional(),
  partnerBirthLongitude: z.number().min(-180).max(180).nullable().optional(),
  partnerBirthTzOffsetMinutes: z.number().int().min(-840).max(840).nullable().optional(),
});

export const coupleAcceptSchema = z.object({
  // Codes are generated uppercase from an unambiguous alphabet; accept any case
  // and normalise in the service, since these get typed by hand.
  inviteCode: z.string().trim().min(4).max(12),
});

export const subscribeSchema = z.object({
  /** One of the ids from `GET /subscription`'s `plans`. */
  planId: z.string().trim().min(1).max(40),
  /** Store receipt id. Ignored until billing is wired — see subscription.service. */
  externalRef: z.string().trim().max(120).optional(),
});

export const insightQuerySchema = z.object({
  mode: discoveryModeSchema.optional(),
});

export const notificationListSchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(50),
});
