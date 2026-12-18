import { ageFromDob, dobRangeForAges } from '../lib/age';
import { ApiError } from '../lib/errors';
import { chartFor, type Chart } from '../lib/chart';
import { boundingBox, distanceKm } from '../lib/geo';
import { prisma } from '../lib/prisma';
import type {
  Diet,
  EducationLevel,
  Frequency,
  Gender,
  KidsPreference,
  MediaKind,
  Pets,
  RelationshipIntent,
} from '../generated/prisma/enums';
import { scoreMany, type Mode } from './compatibility.service';
import { repliesFast } from './reply-speed.service';
import { entitlementsFor } from './subscription.service';

export interface DeckCard {
  userId: string;
  displayName: string;
  age: number;
  gender: Gender;
  bio: string | null;
  jobTitle: string | null;
  company: string | null;
  school: string | null;
  heightCm: number | null;
  city: string | null;
  distanceKm: number | null;
  /** True when this person already liked you — the client shows a badge. */
  likedYou: boolean;
  photos: {
    id: string;
    url: string;
    width: number | null;
    height: number | null;
    kind: MediaKind;
    /** The still a video tile shows. Null on images, where  is the still. */
    thumbnailUrl: string | null;
    durationMs: number | null;
  }[];
  interests: { slug: string; label: string; emoji: string | null }[];

  // --- NÉHO additions ------------------------------------------------------
  pronouns: string | null;
  educationLevel: EducationLevel | null;
  drinking: Frequency | null;
  smoking: Frequency | null;
  workout: Frequency | null;
  kids: KidsPreference | null;
  diet: Diet | null;
  pets: Pets | null;
  relationshipIntent: RelationshipIntent | null;
  /** The design's verified tick. True only once a moderator has approved. */
  isVerified: boolean;
  /** The design's "Replies fast" badge, earned from real reply latency. */
  repliesFast: boolean;
  sunSign: string | null;
  /** Sun / Moon / Rising and the nakshatra — the design's cosmic chips. */
  chart: Chart;
  prompts: { slug: string; question: string; answer: string }[];
  /** 0..100 — the design's "72% Match" pill. */
  matchScore: number | null;
  /** The strongest shared dimension, phrased for a tile. Null when unscored. */
  strapline: string | null;
  /** Which lens produced `matchScore`. */
  mode: Mode;
}

/**
 * Oversample factor. The SQL bounding box is a square around a circular radius,
 * and blocked/incomplete rows fall out afterwards, so we fetch more than we need
 * and trim after the exact distance check.
 */
const OVERSAMPLE = 4;

/**
 * Everything a `DeckCard` reads. Shared so the daily batch renders cards that are
 * byte-for-byte the same shape as the deck's.
 */
const cardSelect = {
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
  lastActiveAt: true,
  pronouns: true,
  educationLevel: true,
  drinking: true,
  smoking: true,
  workout: true,
  kids: true,
  diet: true,
  pets: true,
  relationshipIntent: true,
  verification: true,
  replyCount: true,
  fastReplyCount: true,
  sunSign: true,
  birthTimeMinutes: true,
  birthLatitude: true,
  birthLongitude: true,
  birthTzOffsetMinutes: true,
  photos: {
    orderBy: { position: 'asc' },
    select: {
      id: true,
      url: true,
      width: true,
      height: true,
      kind: true,
      thumbnailUrl: true,
      durationMs: true,
    },
  },
  interests: {
    select: { interest: { select: { slug: true, label: true, emoji: true } } },
  },
  prompts: {
    orderBy: { position: 'asc' },
    select: { answer: true, prompt: { select: { slug: true, question: true } } },
  },
} as const;

type CardRow = Awaited<ReturnType<typeof prisma.profile.findMany<{ select: typeof cardSelect }>>>[number];
type Coords = { latitude: number | null; longitude: number | null };

/** Null whenever either side has not shared a location — never a fake zero. */
function distanceTo(me: Coords, other: Coords): number | null {
  if (me.latitude === null || me.longitude === null) return null;
  if (other.latitude === null || other.longitude === null) return null;
  return distanceKm(
    { latitude: me.latitude, longitude: me.longitude },
    { latitude: other.latitude, longitude: other.longitude },
  );
}

function toCard(
  c: CardRow,
  { dist, likedYou, mode }: { dist: number | null; likedYou: boolean; mode: Mode },
): DeckCard {
  return {
    userId: c.userId,
    displayName: c.displayName,
    age: ageFromDob(c.dateOfBirth),
    gender: c.gender,
    bio: c.bio,
    jobTitle: c.jobTitle,
    company: c.company,
    school: c.school,
    heightCm: c.heightCm,
    city: c.city,
    distanceKm: dist === null ? null : Math.round(dist * 10) / 10,
    likedYou,
    photos: c.photos,
    interests: c.interests.map((i) => i.interest),
    pronouns: c.pronouns,
    educationLevel: c.educationLevel,
    drinking: c.drinking,
    smoking: c.smoking,
    workout: c.workout,
    kids: c.kids,
    diet: c.diet,
    pets: c.pets,
    relationshipIntent: c.relationshipIntent,
    // Only the approved state travels: PENDING and REJECTED are the viewer's
    // own business, and a stranger seeing 'rejected' would be a disclosure.
    isVerified: c.verification === 'APPROVED',
    repliesFast: repliesFast(c.replyCount, c.fastReplyCount),
    sunSign: c.sunSign,
    chart: chartFor(c),
    prompts: c.prompts.map((p) => ({
      slug: p.prompt.slug,
      question: p.prompt.question,
      answer: p.answer,
    })),
    // Filled in by the caller, once a whole shortlist can be scored in one pass.
    matchScore: null,
    strapline: null,
    mode,
  };
}

export async function getDeck(userId: string, limit: number): Promise<DeckCard[]> {
  const me = await prisma.profile.findUnique({
    where: { userId },
    include: { preference: true },
  });

  if (!me) throw ApiError.badRequest('Create your profile first', 'PROFILE_MISSING');
  if (!me.isComplete) throw ApiError.badRequest('Finish onboarding first', 'PROFILE_INCOMPLETE');

  const pref = me.preference;
  const minAge = pref?.minAge ?? 18;
  const maxAge = pref?.maxAge ?? 50;
  const maxDistance = pref?.maxDistanceKm ?? 50;
  const interestedIn = pref?.interestedIn ?? [];

  // COSMIC and the lifestyle filters are paid surfaces; a stale preference row
  // left over from an expired subscription must not keep granting them, so the
  // entitlement is re-checked here rather than trusted from the stored value.
  const entitlements = await entitlementsFor(userId);
  const mode = resolveMode(pref?.mode, entitlements.canUseCosmicMode);
  const advanced = entitlements.canUseAdvancedFilters;

  // Empty array / null always means "no constraint" — a fresh preference row
  // must filter nothing, or existing users would silently lose their deck.
  const listFilter = <T>(values: T[] | undefined) =>
    advanced && values && values.length > 0 ? values : undefined;

  const educationIn = listFilter(pref?.educationIn);
  const drinkingIn = listFilter(pref?.drinkingIn);
  const smokingIn = listFilter(pref?.smokingIn);
  const workoutIn = listFilter(pref?.workoutIn);
  const kidsIn = listFilter(pref?.kidsIn);
  const dietIn = listFilter(pref?.dietIn);
  const intentionsIn = listFilter(pref?.intentionsIn);
  const minHeightCm = advanced ? pref?.minHeightCm ?? null : null;
  const maxHeightCm = advanced ? pref?.maxHeightCm ?? null : null;
  const requirePrompts = advanced ? pref?.requirePrompts ?? false : false;

  const [swiped, blocksMade, blocksGot] = await Promise.all([
    prisma.swipe.findMany({ where: { swiperId: userId }, select: { swipeeId: true } }),
    prisma.block.findMany({ where: { blockerId: userId }, select: { blockedId: true } }),
    prisma.block.findMany({ where: { blockedId: userId }, select: { blockerId: true } }),
  ]);

  const excluded = new Set<string>([
    userId,
    ...swiped.map((s) => s.swipeeId),
    ...blocksMade.map((b) => b.blockedId),
    ...blocksGot.map((b) => b.blockerId),
  ]);

  const dob = dobRangeForAges(minAge, maxAge);
  const hasLocation = me.latitude !== null && me.longitude !== null;
  const box = hasLocation
    ? boundingBox({ latitude: me.latitude!, longitude: me.longitude! }, maxDistance)
    : null;

  const candidates = await prisma.profile.findMany({
    where: {
      isComplete: true,
      isVisible: true,
      userId: { notIn: [...excluded] },
      dateOfBirth: { gte: dob.gte, lte: dob.lte },
      // An empty preference list means "no filter" rather than "match nobody".
      ...(interestedIn.length > 0 ? { gender: { in: interestedIn } } : {}),
      ...(box
        ? {
            latitude: { gte: box.minLat, lte: box.maxLat },
            longitude: { gte: box.minLng, lte: box.maxLng },
          }
        : {}),
      user: { deletedAt: null },
      // Nobody wants an empty card.
      photos: { some: {} },
      // Dating and couple mode are separate populations.
      intent: me.intent,
      ...(educationIn ? { educationLevel: { in: educationIn } } : {}),
      ...(drinkingIn ? { drinking: { in: drinkingIn } } : {}),
      ...(smokingIn ? { smoking: { in: smokingIn } } : {}),
      ...(workoutIn ? { workout: { in: workoutIn } } : {}),
      ...(kidsIn ? { kids: { in: kidsIn } } : {}),
      ...(dietIn ? { diet: { in: dietIn } } : {}),
      ...(intentionsIn ? { relationshipIntent: { in: intentionsIn } } : {}),
      ...(minHeightCm !== null ? { heightCm: { gte: minHeightCm } } : {}),
      ...(maxHeightCm !== null
        ? { heightCm: { ...(minHeightCm !== null ? { gte: minHeightCm } : {}), lte: maxHeightCm } }
        : {}),
      ...(requirePrompts ? { prompts: { some: {} } } : {}),
    },
    orderBy: { lastActiveAt: 'desc' },
    take: limit * OVERSAMPLE,
    select: cardSelect,
  });

  if (candidates.length === 0) return [];

  const incoming = await prisma.swipe.findMany({
    where: {
      swipeeId: userId,
      swiperId: { in: candidates.map((c) => c.userId) },
      action: { in: ['LIKE', 'SUPERLIKE'] },
    },
    select: { swiperId: true, action: true },
  });

  const likedYouBy = new Map(incoming.map((s) => [s.swiperId, s.action]));

  const cards = candidates
    .map((c) => {
      const dist = distanceTo(me, c);

      return {
        card: toCard(c, { dist, likedYou: likedYouBy.has(c.userId), mode }),
        dist,
        lastActiveAt: c.lastActiveAt,
        incomingAction: likedYouBy.get(c.userId),
      };
    })
    // The box is square; drop the corners that fall outside the real radius.
    .filter((x) => x.dist === null || x.dist <= maxDistance);

  const rank = (action: string | undefined) =>
    action === 'SUPERLIKE' ? 0 : action === 'LIKE' ? 1 : 2;

  cards.sort((a, b) => {
    const byIncoming = rank(a.incomingAction) - rank(b.incomingAction);
    if (byIncoming !== 0) return byIncoming;

    if (a.dist !== null && b.dist !== null && a.dist !== b.dist) return a.dist - b.dist;

    return b.lastActiveAt.getTime() - a.lastActiveAt.getTime();
  });

  const top = cards.slice(0, limit);

  // Scored after trimming so the expensive part only runs for cards actually
  // returned, and in one batched call rather than per card.
  const scores = await scoreMany(
    userId,
    top.map((x) => x.card.userId),
    mode,
  );

  for (const entry of top) {
    entry.card.matchScore = scores.get(entry.card.userId)?.score ?? null;
    entry.card.strapline = scores.get(entry.card.userId)?.strapline ?? null;
  }

  return top.map((x) => x.card);
}

/**
 * Builds cards for an explicit list of people, in the order given.
 *
 * Deliberately skips every filter `getDeck` applies: the daily batch was chosen
 * once and must stay put for the day even if the viewer then narrows their
 * filters or swipes someone. Ids that no longer resolve — deleted accounts,
 * profiles that went invisible — are dropped, so the caller must handle a short
 * result.
 */
/**
 * Which lens a user actually scores in.
 *
 * A stored COSMIC preference left over from an expired subscription must not
 * keep granting cosmic scoring, so the saved value is never trusted on its own.
 * This is the only copy of that rule — callers differ in what they have already
 * loaded, but they must not differ in the answer.
 */
export function resolveMode(prefMode: string | null | undefined, canUseCosmic: boolean): Mode {
  return prefMode === 'COSMIC' && canUseCosmic ? 'COSMIC' : 'TERRA';
}

/** `resolveMode` for a caller holding neither the preference nor the entitlement. */
export async function modeFor(userId: string): Promise<Mode> {
  const [profile, entitlements] = await Promise.all([
    prisma.profile.findUnique({
      where: { userId },
      select: { preference: { select: { mode: true } } },
    }),
    entitlementsFor(userId),
  ]);
  return resolveMode(profile?.preference?.mode, entitlements.canUseCosmicMode);
}

export async function cardsByUserIds(userId: string, targetIds: string[]): Promise<DeckCard[]> {
  if (targetIds.length === 0) return [];

  const me = await prisma.profile.findUnique({
    where: { userId },
    select: { latitude: true, longitude: true, preference: { select: { mode: true } } },
  });
  if (!me) throw ApiError.badRequest('Create your profile first', 'PROFILE_MISSING');

  const entitlements = await entitlementsFor(userId);
  const mode = resolveMode(me.preference?.mode, entitlements.canUseCosmicMode);

  const [rows, incoming] = await Promise.all([
    prisma.profile.findMany({
      where: { userId: { in: targetIds }, isVisible: true, user: { deletedAt: null } },
      select: cardSelect,
    }),
    prisma.swipe.findMany({
      where: { swipeeId: userId, swiperId: { in: targetIds }, action: { in: ['LIKE', 'SUPERLIKE'] } },
      select: { swiperId: true },
    }),
  ]);

  const likedYouBy = new Set(incoming.map((s) => s.swiperId));
  const byId = new Map(rows.map((r) => [r.userId, r]));
  const ordered = targetIds.map((id) => byId.get(id)).filter((r): r is CardRow => r !== undefined);

  const scores = await scoreMany(
    userId,
    ordered.map((r) => r.userId),
    mode,
  );

  return ordered.map((r) => {
    const card = toCard(r, { dist: distanceTo(me, r), likedYou: likedYouBy.has(r.userId), mode });
    card.matchScore = scores.get(r.userId)?.score ?? null;
    card.strapline = scores.get(r.userId)?.strapline ?? null;
    return card;
  });
}

export async function touchLastActive(userId: string): Promise<void> {
  await prisma.profile.updateMany({ where: { userId }, data: { lastActiveAt: new Date() } });
}
