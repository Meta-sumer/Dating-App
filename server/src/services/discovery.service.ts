import { ageFromDob, dobRangeForAges } from '../lib/age';
import { ApiError } from '../lib/errors';
import { boundingBox, distanceKm } from '../lib/geo';
import { prisma } from '../lib/prisma';
import type {
  EducationLevel,
  Frequency,
  Gender,
  KidsPreference,
} from '../generated/prisma/enums';
import { scoreMany, type Mode } from './compatibility.service';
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
  photos: { id: string; url: string; width: number | null; height: number | null }[];
  interests: { slug: string; label: string; emoji: string | null }[];

  // --- NÉHO additions ------------------------------------------------------
  pronouns: string | null;
  educationLevel: EducationLevel | null;
  drinking: Frequency | null;
  smoking: Frequency | null;
  workout: Frequency | null;
  kids: KidsPreference | null;
  sunSign: string | null;
  prompts: { slug: string; question: string; answer: string }[];
  /** 0..100 — the design's "72% Match" pill. */
  matchScore: number | null;
  /** Which lens produced `matchScore`. */
  mode: Mode;
}

/**
 * Oversample factor. The SQL bounding box is a square around a circular radius,
 * and blocked/incomplete rows fall out afterwards, so we fetch more than we need
 * and trim after the exact distance check.
 */
const OVERSAMPLE = 4;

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
  const mode: Mode = pref?.mode === 'COSMIC' && entitlements.canUseCosmicMode ? 'COSMIC' : 'TERRA';
  const advanced = entitlements.canUseAdvancedFilters;

  // Empty array / null always means "no constraint" — a fresh preference row
  // must filter nothing, or existing users would silently lose their deck.
  const listFilter = <T>(values: T[] | undefined) =>
    advanced && values && values.length > 0 ? values : undefined;

  const educationIn = listFilter(pref?.educationIn);
  const drinkingIn = listFilter(pref?.drinkingIn);
  const smokingIn = listFilter(pref?.smokingIn);
  const kidsIn = listFilter(pref?.kidsIn);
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
      ...(kidsIn ? { kids: { in: kidsIn } } : {}),
      ...(minHeightCm !== null ? { heightCm: { gte: minHeightCm } } : {}),
      ...(maxHeightCm !== null
        ? { heightCm: { ...(minHeightCm !== null ? { gte: minHeightCm } : {}), lte: maxHeightCm } }
        : {}),
      ...(requirePrompts ? { prompts: { some: {} } } : {}),
    },
    orderBy: { lastActiveAt: 'desc' },
    take: limit * OVERSAMPLE,
    select: {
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
      sunSign: true,
      photos: {
        orderBy: { position: 'asc' },
        select: { id: true, url: true, width: true, height: true },
      },
      interests: {
        select: { interest: { select: { slug: true, label: true, emoji: true } } },
      },
      prompts: {
        orderBy: { position: 'asc' },
        select: { answer: true, prompt: { select: { slug: true, question: true } } },
      },
    },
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
      const canMeasure = hasLocation && c.latitude !== null && c.longitude !== null;
      const dist = canMeasure
        ? distanceKm(
            { latitude: me.latitude!, longitude: me.longitude! },
            { latitude: c.latitude!, longitude: c.longitude! },
          )
        : null;

      return {
        card: {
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
          likedYou: likedYouBy.has(c.userId),
          photos: c.photos,
          interests: c.interests.map((i) => i.interest),
          pronouns: c.pronouns,
          educationLevel: c.educationLevel,
          drinking: c.drinking,
          smoking: c.smoking,
          workout: c.workout,
          kids: c.kids,
          sunSign: c.sunSign,
          prompts: c.prompts.map((p) => ({
            slug: p.prompt.slug,
            question: p.prompt.question,
            answer: p.answer,
          })),
          // Filled in below, once the whole shortlist can be scored in one pass.
          // Annotated because `satisfies` would otherwise infer the literal `null`
          // and make the assignment after scoring a type error.
          matchScore: null as number | null,
          mode,
        } satisfies DeckCard,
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
  }

  return top.map((x) => x.card);
}

export async function touchLastActive(userId: string): Promise<void> {
  await prisma.profile.updateMany({ where: { userId }, data: { lastActiveAt: new Date() } });
}
