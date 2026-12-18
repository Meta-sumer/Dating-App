import { ageFromDob } from '../lib/age';
import { ApiError } from '../lib/errors';
import { distanceKm } from '../lib/geo';
import { prisma } from '../lib/prisma';
import { chartFor } from '../lib/chart';
import { sunSignOf } from '../lib/zodiac';
import * as karma from './karma.service';
import type {
  Diet,
  DiscoveryMode,
  EducationLevel,
  Frequency,
  Gender,
  HasChildren,
  MediaKind,
  Pets,
  Intent,
  Religion,
  Sexuality,
  KidsPreference,
  RelationshipIntent,
} from '../generated/prisma/enums';

export const MAX_PHOTOS = 9;

const profileSelect = {
  id: true,
  userId: true,
  displayName: true,
  dateOfBirth: true,
  gender: true,
  bio: true,
  jobTitle: true,
  company: true,
  school: true,
  heightCm: true,
  city: true,
  latitude: true,
  longitude: true,
  isComplete: true,
  isVisible: true,
  lastActiveAt: true,

  pronouns: true,
  educationLevel: true,
  drinking: true,
  smoking: true,
  workout: true,
  kids: true,
  diet: true,
  relationshipIntent: true,
  religion: true,
  sexuality: true,
  hasChildren: true,
  pets: true,
  verification: true,
  verifiedAt: true,
  birthTimeMinutes: true,
  birthPlace: true,
  birthLatitude: true,
  birthLongitude: true,
  birthTzOffsetMinutes: true,
  sunSign: true,
  intent: true,

  photos: {
    orderBy: { position: 'asc' as const },
    select: {
      id: true,
      url: true,
      width: true,
      height: true,
      position: true,
      kind: true,
      thumbnailUrl: true,
      durationMs: true,
    },
  },
  interests: { select: { interest: { select: { slug: true, label: true, emoji: true } } } },
  prompts: {
    orderBy: { position: 'asc' as const },
    select: { answer: true, position: true, prompt: { select: { slug: true, question: true } } },
  },
  preference: {
    select: {
      minAge: true,
      maxAge: true,
      interestedIn: true,
      maxDistanceKm: true,
      minHeightCm: true,
      maxHeightCm: true,
      educationIn: true,
      drinkingIn: true,
      workoutIn: true,
      smokingIn: true,
      kidsIn: true,
      dietIn: true,
      intentionsIn: true,
      requirePrompts: true,
      mode: true,
    },
  },
} as const;

function shape<
  T extends {
    dateOfBirth: Date;
    birthTimeMinutes: number | null;
    birthLatitude: number | null;
    birthLongitude: number | null;
    birthTzOffsetMinutes: number | null;
    interests: { interest: unknown }[];
    prompts: { answer: string; position: number; prompt: { slug: string; question: string } }[];
  },
>(p: T) {
  const { dateOfBirth, interests, prompts, ...rest } = p;
  return {
    ...rest,
    dateOfBirth: dateOfBirth.toISOString().slice(0, 10),
    age: ageFromDob(dateOfBirth),
    // Computed rather than stored: it is a few dozen flops, and a cached copy
    // would go stale the moment a birth time or place is corrected.
    chart: chartFor({
      dateOfBirth,
      birthTimeMinutes: p.birthTimeMinutes,
      birthLatitude: p.birthLatitude,
      birthLongitude: p.birthLongitude,
      birthTzOffsetMinutes: p.birthTzOffsetMinutes,
    }),
    interests: interests.map((i) => i.interest),
    prompts: prompts.map((p2) => ({
      slug: p2.prompt.slug,
      question: p2.prompt.question,
      answer: p2.answer,
      position: p2.position,
    })),
  };
}

export async function getMyProfile(userId: string) {
  const profile = await prisma.profile.findUnique({ where: { userId }, select: profileSelect });
  return profile ? shape(profile) : null;
}

export interface ProfileInput {
  displayName?: string;
  dateOfBirth?: Date;
  gender?: Gender;
  bio?: string;
  jobTitle?: string;
  company?: string;
  school?: string;
  heightCm?: number;
  city?: string;
}

export async function upsertProfile(userId: string, input: ProfileInput) {
  const existing = await prisma.profile.findUnique({ where: { userId }, select: { id: true } });

  if (!existing) {
    if (!input.displayName || !input.dateOfBirth || !input.gender) {
      throw ApiError.badRequest(
        'displayName, dateOfBirth and gender are required to create a profile',
        'PROFILE_INCOMPLETE_INPUT',
      );
    }

    await prisma.profile.create({
      data: {
        userId,
        displayName: input.displayName,
        dateOfBirth: input.dateOfBirth,
        gender: input.gender,
        bio: input.bio,
        jobTitle: input.jobTitle,
        company: input.company,
        school: input.school,
        heightCm: input.heightCm,
        city: input.city,
        // Cached so discovery does not recompute it per candidate.
        sunSign: sunSignOf(input.dateOfBirth),
        // Every new profile gets defaults so discovery has something to filter on.
        preference: { create: {} },
      },
    });
  } else {
    await prisma.profile.update({
      where: { userId },
      data: {
        ...input,
        // The cached sign must follow any change of birth date.
        ...(input.dateOfBirth ? { sunSign: sunSignOf(input.dateOfBirth) } : {}),
      },
    });
  }

  await recomputeCompleteness(userId);
  return getMyProfile(userId);
}

export async function updateLocation(
  userId: string,
  input: { latitude: number; longitude: number; city?: string },
) {
  await prisma.profile.update({
    where: { userId },
    data: { latitude: input.latitude, longitude: input.longitude, city: input.city },
  });
  return getMyProfile(userId);
}

/**
 * Everything the filter sheet can set. Listed out rather than left as a loose
 * object because the route casts `req.body` to this type — if it were narrower
 * than the zod schema the extra keys would still reach Prisma untyped.
 */
export interface PreferenceInput {
  minAge?: number;
  maxAge?: number;
  interestedIn?: Gender[];
  maxDistanceKm?: number;
  minHeightCm?: number | null;
  maxHeightCm?: number | null;
  educationIn?: EducationLevel[];
  drinkingIn?: Frequency[];
  smokingIn?: Frequency[];
  workoutIn?: Frequency[];
  kidsIn?: KidsPreference[];
  dietIn?: Diet[];
  intentionsIn?: RelationshipIntent[];
  requirePrompts?: boolean;
  mode?: DiscoveryMode;
}

export async function updatePreference(userId: string, input: PreferenceInput) {
  const profile = await prisma.profile.findUnique({ where: { userId }, select: { id: true } });
  if (!profile) throw ApiError.badRequest('Create your profile first', 'PROFILE_MISSING');

  await prisma.preference.upsert({
    where: { profileId: profile.id },
    create: { profileId: profile.id, ...input },
    update: input,
  });

  await recomputeCompleteness(userId);
  return getMyProfile(userId);
}

export interface LifestyleInput {
  pronouns?: string | null;
  educationLevel?: EducationLevel | null;
  drinking?: Frequency | null;
  smoking?: Frequency | null;
  workout?: Frequency | null;
  kids?: KidsPreference | null;
  diet?: Diet | null;
  relationshipIntent?: RelationshipIntent | null;
  religion?: Religion | null;
  sexuality?: Sexuality | null;
  hasChildren?: HasChildren | null;
  pets?: Pets | null;
}

/** Partial by design — the onboarding steps save one answer at a time. */
export async function updateLifestyle(userId: string, input: LifestyleInput) {
  await requireProfile(userId);
  await prisma.profile.update({ where: { userId }, data: input });
  return getMyProfile(userId);
}

export interface BirthDetailsInput {
  birthTimeMinutes?: number | null;
  birthPlace?: string | null;
  birthLatitude?: number | null;
  birthLongitude?: number | null;
  birthTzOffsetMinutes?: number | null;
}

export async function updateBirthDetails(userId: string, input: BirthDetailsInput) {
  await requireProfile(userId);
  await prisma.profile.update({ where: { userId }, data: input });
  return getMyProfile(userId);
}

export async function setIntent(userId: string, intent: Intent) {
  await requireProfile(userId);
  await prisma.profile.update({ where: { userId }, data: { intent } });
  return getMyProfile(userId);
}

/**
 * Replaces the whole prompt set. Positions are reassigned from the incoming order,
 * and the delete-then-insert runs in one transaction because `(profileId, position)`
 * is unique — writing the new rows alongside the old ones would collide.
 */
export async function setPrompts(
  userId: string,
  answers: { promptSlug: string; answer: string }[],
) {
  const profile = await requireProfile(userId);

  const prompts = await prisma.prompt.findMany({
    where: { slug: { in: answers.map((a) => a.promptSlug) }, isActive: true },
    select: { id: true, slug: true },
  });
  const idBySlug = new Map(prompts.map((p) => [p.slug, p.id]));

  const missing = answers.filter((a) => !idBySlug.has(a.promptSlug)).map((a) => a.promptSlug);
  if (missing.length > 0) {
    throw ApiError.badRequest(`Unknown prompts: ${missing.join(', ')}`, 'PROMPT_NOT_FOUND');
  }

  await prisma.$transaction([
    prisma.profilePrompt.deleteMany({ where: { profileId: profile.id } }),
    ...answers.map((a, position) =>
      prisma.profilePrompt.create({
        data: {
          profileId: profile.id,
          promptId: idBySlug.get(a.promptSlug)!,
          answer: a.answer,
          position,
        },
      }),
    ),
  ]);

  return getMyProfile(userId);
}

async function requireProfile(userId: string) {
  const profile = await prisma.profile.findUnique({ where: { userId }, select: { id: true } });
  if (!profile) throw ApiError.badRequest('Create your profile first', 'PROFILE_MISSING');
  return profile;
}

export async function setInterests(userId: string, slugs: string[]) {
  const profile = await prisma.profile.findUnique({ where: { userId }, select: { id: true } });
  if (!profile) throw ApiError.badRequest('Create your profile first', 'PROFILE_MISSING');

  const interests = await prisma.interest.findMany({
    where: { slug: { in: slugs } },
    select: { id: true, slug: true },
  });

  const unknown = slugs.filter((s) => !interests.some((i) => i.slug === s));
  if (unknown.length > 0) {
    throw ApiError.badRequest(`Unknown interests: ${unknown.join(', ')}`, 'UNKNOWN_INTEREST');
  }

  await prisma.$transaction([
    prisma.profileInterest.deleteMany({ where: { profileId: profile.id } }),
    prisma.profileInterest.createMany({
      data: interests.map((i) => ({ profileId: profile.id, interestId: i.id })),
    }),
  ]);

  return getMyProfile(userId);
}

export async function addPhoto(
  userId: string,
  input: {
    url: string;
    storageKey?: string;
    width?: number;
    height?: number;
    kind?: MediaKind;
    /** Required for video: a tile cannot decode a clip just to show something. */
    thumbnailUrl?: string;
    durationMs?: number;
  },
) {
  if (input.kind === 'VIDEO' && !input.thumbnailUrl) {
    throw ApiError.badRequest('A video needs a thumbnail', 'THUMBNAIL_MISSING');
  }

  if (input.kind === 'VIDEO' && !(await hasPrimaryImage(userId))) {
    throw ApiError.badRequest('Add a photo before adding a video', 'PRIMARY_PHOTO_REQUIRED');
  }

  const profile = await prisma.profile.findUnique({
    where: { userId },
    select: { id: true, _count: { select: { photos: true } } },
  });
  if (!profile) throw ApiError.badRequest('Create your profile first', 'PROFILE_MISSING');

  if (profile._count.photos >= MAX_PHOTOS) {
    throw ApiError.badRequest(`You can have at most ${MAX_PHOTOS} photos`, 'PHOTO_LIMIT');
  }

  const last = await prisma.photo.findFirst({
    where: { profileId: profile.id },
    orderBy: { position: 'desc' },
    select: { position: true },
  });

  await prisma.photo.create({
    data: {
      profileId: profile.id,
      url: input.url,
      storageKey: input.storageKey,
      width: input.width,
      height: input.height,
      kind: input.kind ?? 'IMAGE',
      thumbnailUrl: input.thumbnailUrl,
      durationMs: input.durationMs,
      position: last ? last.position + 1 : 0,
    },
  });

  await recomputeCompleteness(userId);
  return getMyProfile(userId);
}

export async function deletePhoto(userId: string, photoId: string) {
  const photo = await prisma.photo.findUnique({
    where: { id: photoId },
    select: { id: true, profileId: true, kind: true, profile: { select: { userId: true } } },
  });

  if (!photo || photo.profile.userId !== userId) {
    throw ApiError.notFound('Photo not found', 'PHOTO_NOT_FOUND');
  }

  // Deleting closes the gap, so whatever sits next becomes the primary. If that
  // is a video the profile would render broken everywhere — see `reorderPhotos`.
  const next = await prisma.photo.findFirst({
    where: { profileId: photo.profileId, id: { not: photoId } },
    orderBy: { position: 'asc' },
    select: { kind: true },
  });
  if (next?.kind === 'VIDEO') {
    throw ApiError.badRequest('Your first slot must be a photo', 'PRIMARY_PHOTO_REQUIRED');
  }

  await prisma.photo.delete({ where: { id: photoId } });
  await normalisePositions(photo.profileId);
  await recomputeCompleteness(userId);
  return getMyProfile(userId);
}

export async function reorderPhotos(userId: string, photoIds: string[]) {
  const profile = await prisma.profile.findUnique({
    where: { userId },
    select: { id: true, photos: { select: { id: true, kind: true } } },
  });
  if (!profile) throw ApiError.badRequest('Create your profile first', 'PROFILE_MISSING');

  const owned = new Set(profile.photos.map((p) => p.id));
  if (photoIds.length !== owned.size || photoIds.some((id) => !owned.has(id))) {
    throw ApiError.badRequest('photoIds must list exactly your current photos', 'PHOTO_SET_MISMATCH');
  }

  // Position 0 is the primary photo, and the whole product renders it as a
  // still — deck cards, match tiles, chat headers, push payloads. A video there
  // would break all of them at once, so it is refused rather than special-cased
  // in every consumer.
  const first = profile.photos.find((p) => p.id === photoIds[0]);
  if (first?.kind === 'VIDEO') {
    throw ApiError.badRequest('Your first slot must be a photo', 'PRIMARY_PHOTO_REQUIRED');
  }

  // [profileId, position] is unique, so shifting into the final positions
  // directly would collide mid-update. Park everything on negative positions
  // first — those can never clash with a real one.
  await prisma.$transaction([
    ...photoIds.map((id, index) =>
      prisma.photo.update({ where: { id }, data: { position: -(index + 1) } }),
    ),
    ...photoIds.map((id, index) => prisma.photo.update({ where: { id }, data: { position: index } })),
  ]);

  return getMyProfile(userId);
}

/**
 * Submits a selfie for photo verification.
 *
 * Re-submitting is allowed from any state except PENDING — a rejected user
 * should be able to try again with a better shot, and an approved one who
 * changed their photos may want to re-confirm. Blocking while PENDING keeps a
 * user from flooding the review queue with the same face.
 */
export async function submitVerification(userId: string, selfieUrl: string) {
  const profile = await prisma.profile.findUnique({
    where: { userId },
    select: { verification: true, _count: { select: { photos: true } } },
  });
  if (!profile) throw ApiError.badRequest('Create your profile first', 'PROFILE_MISSING');

  if (profile.verification === 'PENDING') {
    throw ApiError.badRequest('Your verification is already being reviewed', 'ALREADY_PENDING');
  }

  // The check is "is this the same person as the profile", so there has to be a
  // profile to compare against.
  if (profile._count.photos === 0) {
    throw ApiError.badRequest('Add a profile photo first', 'PHOTO_REQUIRED');
  }

  await prisma.profile.update({
    where: { userId },
    data: { verification: 'PENDING', verificationPhotoUrl: selfieUrl, verifiedAt: null },
  });

  return getMyProfile(userId);
}

/** Whether the profile has a still to keep in position 0. See `reorderPhotos`. */
async function hasPrimaryImage(userId: string): Promise<boolean> {
  const count = await prisma.photo.count({
    where: { profile: { userId }, kind: 'IMAGE' },
  });
  return count > 0;
}

async function normalisePositions(profileId: string) {
  const photos = await prisma.photo.findMany({
    where: { profileId },
    orderBy: { position: 'asc' },
    select: { id: true },
  });

  await prisma.$transaction([
    ...photos.map((p, index) =>
      prisma.photo.update({ where: { id: p.id }, data: { position: -(index + 1) } }),
    ),
    ...photos.map((p, index) =>
      prisma.photo.update({ where: { id: p.id }, data: { position: index } }),
    ),
  ]);
}

export async function setVisibility(userId: string, isVisible: boolean) {
  await prisma.profile.update({ where: { userId }, data: { isVisible } });
  return getMyProfile(userId);
}

/**
 * A profile only enters other people's decks once it has a name, a birthday, a
 * gender, at least one photo and saved preferences.
 */
export async function recomputeCompleteness(userId: string): Promise<boolean> {
  const profile = await prisma.profile.findUnique({
    where: { userId },
    select: {
      id: true,
      displayName: true,
      gender: true,
      isComplete: true,
      preference: { select: { id: true } },
      _count: { select: { photos: true } },
    },
  });
  if (!profile) return false;

  const isComplete =
    profile.displayName.trim().length >= 2 &&
    profile._count.photos >= 1 &&
    profile.preference !== null;

  if (isComplete !== profile.isComplete) {
    await prisma.profile.update({ where: { id: profile.id }, data: { isComplete } });
  }

  if (isComplete) {
    // Idempotency key means this pays out once, even though completeness is
    // recomputed on every profile write.
    await karma.award({
      userId,
      reason: 'PROFILE_COMPLETED',
      idempotencyKey: 'profile:completed',
      note: 'Completed your profile',
    });
  }

  return isComplete;
}

/** Another user's profile, as seen by `viewerId`. */
export async function getPublicProfile(viewerId: string, targetUserId: string) {
  const blocked = await prisma.block.findFirst({
    where: {
      OR: [
        { blockerId: viewerId, blockedId: targetUserId },
        { blockerId: targetUserId, blockedId: viewerId },
      ],
    },
    select: { id: true },
  });
  if (blocked) throw ApiError.notFound('Profile not found', 'PROFILE_NOT_FOUND');

  const target = await prisma.profile.findFirst({
    where: { userId: targetUserId, user: { deletedAt: null } },
    select: profileSelect,
  });
  if (!target) throw ApiError.notFound('Profile not found', 'PROFILE_NOT_FOUND');

  const viewer = await prisma.profile.findUnique({
    where: { userId: viewerId },
    select: { latitude: true, longitude: true },
  });

  const canMeasure =
    viewer?.latitude != null &&
    viewer.longitude != null &&
    target.latitude != null &&
    target.longitude != null;

  const dist = canMeasure
    ? distanceKm(
        { latitude: viewer.latitude!, longitude: viewer.longitude! },
        { latitude: target.latitude!, longitude: target.longitude! },
      )
    : null;

  // `verification` and `verifiedAt` are stripped and collapsed to a boolean.
  // Whether someone is verified is public; that they tried and were rejected,
  // or are waiting on a moderator, is theirs alone.
  const { latitude, longitude, isVisible, isComplete, preference, verification, verifiedAt, ...safe } =
    shape(target);

  return {
    ...safe,
    isVerified: verification === 'APPROVED',
    distanceKm: dist === null ? null : Math.round(dist * 10) / 10,
  };
}

export async function deleteAccount(userId: string): Promise<void> {
  // Soft delete: reports and message history must survive for moderation, but
  // the account stops appearing anywhere and the phone is freed for re-signup.
  await prisma.$transaction([
    prisma.profile.updateMany({ where: { userId }, data: { isVisible: false, isComplete: false } }),
    prisma.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    }),
    prisma.user.update({
      where: { id: userId },
      data: { deletedAt: new Date(), phone: `deleted:${userId}`.slice(0, 20) },
    }),
  ]);
}
