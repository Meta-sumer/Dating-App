import { z } from 'zod';

import { MIN_AGE, ageFromDob } from '../lib/age';

export const genderSchema = z.enum(['MALE', 'FEMALE', 'NON_BINARY', 'OTHER']);

/**
 * Accepts a plain YYYY-MM-DD string and hands the handler a real Date. Parsed as
 * UTC midnight so the stored @db.Date never shifts by a day across timezones.
 */
const dateOfBirthSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date of birth must be YYYY-MM-DD')
  .transform((value, ctx) => {
    const date = new Date(`${value}T00:00:00.000Z`);
    if (Number.isNaN(date.getTime())) {
      ctx.addIssue({ code: 'custom', message: 'Invalid date' });
      return z.NEVER;
    }
    const age = ageFromDob(date);
    if (age < MIN_AGE) {
      ctx.addIssue({ code: 'custom', message: `You must be at least ${MIN_AGE} to use Meta` });
      return z.NEVER;
    }
    if (age > 120) {
      ctx.addIssue({ code: 'custom', message: 'Invalid date of birth' });
      return z.NEVER;
    }
    return date;
  });

export const frequencySchema = z.enum(['NEVER', 'RARELY', 'SOMETIMES', 'OFTEN']);
export const kidsSchema = z.enum([
  'WANT',
  'DONT_WANT',
  'HAVE_AND_WANT_MORE',
  'HAVE_AND_DONT_WANT',
  'UNSURE',
]);
export const educationSchema = z.enum([
  'HIGH_SCHOOL',
  'UNDERGRADUATE',
  'POSTGRADUATE',
  'DOCTORATE',
  'OTHER',
]);
export const dietSchema = z.enum(['OMNIVORE','VEGETARIAN','EGGETARIAN','VEGAN','JAIN','HALAL','OTHER']);
export const relationshipIntentSchema = z.enum(['LONG_TERM','CASUAL','EXPLORING']);
export const intentSchema = z.enum(['DATING', 'COUPLE']);
export const discoveryModeSchema = z.enum(['TERRA', 'COSMIC']);

export const upsertProfileSchema = z.object({
  displayName: z.string().trim().min(2).max(50),
  dateOfBirth: dateOfBirthSchema,
  gender: genderSchema,
  bio: z.string().trim().max(500).optional(),
  jobTitle: z.string().trim().max(80).optional(),
  company: z.string().trim().max(80).optional(),
  school: z.string().trim().max(80).optional(),
  heightCm: z.coerce.number().int().min(100).max(250).optional(),
  city: z.string().trim().max(80).optional(),
});

/** Lifestyle answers — every field optional so a screen can save one at a time. */
export const updateLifestyleSchema = z.object({
  pronouns: z.string().trim().max(30).nullish(),
  educationLevel: educationSchema.nullish(),
  drinking: frequencySchema.nullish(),
  smoking: frequencySchema.nullish(),
  workout: frequencySchema.nullish(),
  kids: kidsSchema.nullish(),
  diet: dietSchema.nullish(),
  relationshipIntent: relationshipIntentSchema.nullish(),
  religion: z
    .enum([
      'HINDU',
      'MUSLIM',
      'CHRISTIAN',
      'SIKH',
      'BUDDHIST',
      'JAIN',
      'SPIRITUAL_NOT_RELIGIOUS',
      'NO_RELIGION',
      'PREFER_NOT_TO_SAY',
    ])
    .nullish(),
  sexuality: z
    .enum(['STRAIGHT', 'GAY', 'LESBIAN', 'BISEXUAL', 'ASEXUAL', 'PREFER_NOT_TO_SAY'])
    .nullish(),
  hasChildren: z.enum(['YES', 'NO', 'PREFER_NOT_TO_SAY']).nullish(),
  pets: z.enum(['DOG', 'CAT', 'BOTH', 'OTHER', 'NONE', 'PREFER_NOT_TO_SAY']).nullish(),
});

/**
 * Birth details for COSMIC mode. Time is minutes past local midnight at the birth
 * place, which is what a chart actually needs — a timestamp would be re-anchored
 * to whatever timezone the server happened to be in.
 */
export const updateBirthDetailsSchema = z.object({
  birthTimeMinutes: z.coerce.number().int().min(0).max(1439).nullish(),
  birthPlace: z.string().trim().max(120).nullish(),
  birthLatitude: z.coerce.number().min(-90).max(90).nullish(),
  birthLongitude: z.coerce.number().min(-180).max(180).nullish(),
  /** UTC offset of the birth place, in minutes. -720..+840 covers every real zone. */
  birthTzOffsetMinutes: z.coerce.number().int().min(-720).max(840).nullish(),
});

export const setIntentSchema = z.object({ intent: intentSchema });

export const setPromptsSchema = z.object({
  /** Replaces the whole set; order in the array is the display order. */
  answers: z
    .array(
      z.object({
        promptSlug: z.string().trim().min(1).max(60),
        answer: z.string().trim().min(1).max(300),
      }),
    )
    .max(5),
});

export const patchProfileSchema = upsertProfileSchema.partial();

export const updateLocationSchema = z.object({
  latitude: z.coerce.number().min(-90).max(90),
  longitude: z.coerce.number().min(-180).max(180),
  city: z.string().trim().max(80).optional(),
});

export const updatePreferenceSchema = z
  .object({
    minAge: z.coerce.number().int().min(MIN_AGE).max(100).optional(),
    maxAge: z.coerce.number().int().min(MIN_AGE).max(100).optional(),
    interestedIn: z.array(genderSchema).min(1).max(4).optional(),
    maxDistanceKm: z.coerce.number().int().min(1).max(500).optional(),

    // --- Filter screen. An empty array clears that filter. -------------------
    minHeightCm: z.coerce.number().int().min(100).max(250).nullish(),
    maxHeightCm: z.coerce.number().int().min(100).max(250).nullish(),
    educationIn: z.array(educationSchema).max(5).optional(),
    drinkingIn: z.array(frequencySchema).max(4).optional(),
    smokingIn: z.array(frequencySchema).max(4).optional(),
    workoutIn: z.array(frequencySchema).max(4).optional(),
    kidsIn: z.array(kidsSchema).max(5).optional(),
    dietIn: z.array(dietSchema).max(7).optional(),
    intentionsIn: z.array(relationshipIntentSchema).max(3).optional(),
    requirePrompts: z.boolean().optional(),
    mode: discoveryModeSchema.optional(),
  })
  .refine((v) => v.minAge === undefined || v.maxAge === undefined || v.minAge <= v.maxAge, {
    message: 'minAge must be less than or equal to maxAge',
    path: ['minAge'],
  })
  .refine(
    (v) =>
      v.minHeightCm === undefined ||
      v.minHeightCm === null ||
      v.maxHeightCm === undefined ||
      v.maxHeightCm === null ||
      v.minHeightCm <= v.maxHeightCm,
    { message: 'minHeightCm must be less than or equal to maxHeightCm', path: ['minHeightCm'] },
  );

export const setInterestsSchema = z.object({
  slugs: z.array(z.string().trim().min(1).max(50)).max(10),
});

export const addPhotoSchema = z.object({
  url: z.string().url().max(500),
  storageKey: z.string().max(500).optional(),
  width: z.coerce.number().int().positive().optional(),
  height: z.coerce.number().int().positive().optional(),
});

export const reorderPhotosSchema = z.object({
  /** Photo ids in their new display order; index 0 becomes the primary photo. */
  photoIds: z.array(z.string().uuid()).min(1).max(9),
});

export const setVisibilitySchema = z.object({
  isVisible: z.boolean(),
});
