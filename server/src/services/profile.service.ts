import { ageFromDob } from '../lib/age';
import { ApiError } from '../lib/errors';
import { distanceKm } from '../lib/geo';
import { prisma } from '../lib/prisma';
import { sunSignOf } from '../lib/zodiac';
import * as karma from './karma.service';
import type {
  EducationLevel,
  Frequency,
  Gender,
  Intent,
  KidsPreference,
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
  birthTimeMinutes: true,
  birthPlace: true,
  birthLatitude: true,
  birthLongitude: true,
  sunSign: true,
  intent: true,

  photos: {
    orderBy: { position: 'asc' as const },
    select: { id: true, url: true, width: true, height: true, position: true },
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
      smokingIn: true,
      kidsIn: true,
      requirePrompts: true,
      mode: true,
    },
  },
} as const;

function shape<
  T extends {
    dateOfBirth: Date;
    interests: { interest: unknown }[];
    prompts: { answer: string; position: number; prompt: { slug: string; question: string } }[];
  },
>(p: T) {
  const { dateOfBirth, interests, prompts, ...rest } = p;
  return {
    ...rest,
    dateOfBirth: dateOfBirth.toISOString().slice(0, 10),
    age: ageFromDob(dateOfBirth),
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

export async function updatePreference(
  userId: string,
  input: { minAge?: number; maxAge?: number; interestedIn?: Gender[]; maxDistanceKm?: number },
) {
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
  input: { url: string; storageKey?: string; width?: number; height?: number },
) {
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
      position: last ? last.position + 1 : 0,
    },
  });

  await recomputeCompleteness(userId);
  return getMyProfile(userId);
}

export async function deletePhoto(userId: string, photoId: string) {
  const photo = await prisma.photo.findUnique({
    where: { id: photoId },
    select: { id: true, profileId: true, profile: { select: { userId: true } } },
  });

  if (!photo || photo.profile.userId !== userId) {
    throw ApiError.notFound('Photo not found', 'PHOTO_NOT_FOUND');
  }

  await prisma.photo.delete({ where: { id: photoId } });
  await normalisePositions(photo.profileId);
  await recomputeCompleteness(userId);
  return getMyProfile(userId);
}

export async function reorderPhotos(userId: string, photoIds: string[]) {
  const profile = await prisma.profile.findUnique({
    where: { userId },
    select: { id: true, photos: { select: { id: true } } },
  });
  if (!profile) throw ApiError.badRequest('Create your profile first', 'PROFILE_MISSING');

  const owned = new Set(profile.photos.map((p) => p.id));
  if (photoIds.length !== owned.size || photoIds.some((id) => !owned.has(id))) {
    throw ApiError.badRequest('photoIds must list exactly your current photos', 'PHOTO_SET_MISMATCH');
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

  const { latitude, longitude, isVisible, isComplete, preference, ...safe } = shape(target);

  return { ...safe, distanceKm: dist === null ? null : Math.round(dist * 10) / 10 };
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
