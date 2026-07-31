import { createHash } from 'node:crypto';

import { prisma } from '../lib/prisma';
import { cosmicConfidence, elementOf, signAffinity, sunSignOf, type Sign } from '../lib/zodiac';

export type Mode = 'TERRA' | 'COSMIC';

export interface Facet {
  key: string;
  label: string;
  /** 0..100 for this facet alone. */
  score: number;
  /** Share of the overall score this facet contributed, 0..1. */
  weight: number;
  detail: string;
}

export interface CompatibilityResult {
  /** 0..100, or null when there was nothing comparable to score on. */
  score: number | null;
  mode: Mode;
  facets: Facet[];
  /** Lower when the inputs are thin — no audit answers, no birth time. */
  confidence: number;
}

/** The shape both scoring and hashing need. Kept narrow so callers can batch-select. */
export interface ScoringProfile {
  userId: string;
  dateOfBirth: Date;
  sunSign: string | null;
  birthTimeMinutes: number | null;
  birthLatitude: number | null;
  latitude: number | null;
  longitude: number | null;
  drinking: string | null;
  smoking: string | null;
  workout: string | null;
  kids: string | null;
  educationLevel: string | null;
  interestSlugs: string[];
  /** trait -> mean weight in -2..2, from the starter audit. */
  traits: Record<string, number>;
  updatedAt: Date;
}

const FREQUENCY_ORDER = ['NEVER', 'RARELY', 'SOMETIMES', 'OFTEN'];

/** 0..1 — how close two frequency answers are on the shared 4-point scale. */
function frequencyAffinity(a: string | null, b: string | null): number | null {
  if (!a || !b) return null;
  const ai = FREQUENCY_ORDER.indexOf(a);
  const bi = FREQUENCY_ORDER.indexOf(b);
  if (ai < 0 || bi < 0) return null;
  return 1 - Math.abs(ai - bi) / (FREQUENCY_ORDER.length - 1);
}

/**
 * Kids is the one lifestyle answer where disagreement is a hard incompatibility
 * rather than a matter of degree, so it gets its own table instead of a distance.
 */
function kidsAffinity(a: string | null, b: string | null): number | null {
  if (!a || !b) return null;
  if (a === 'UNSURE' || b === 'UNSURE') return 0.6;

  const wantsMore = (v: string) => v === 'WANT' || v === 'HAVE_AND_WANT_MORE';
  const wantsNone = (v: string) => v === 'DONT_WANT' || v === 'HAVE_AND_DONT_WANT';

  if (wantsMore(a) && wantsMore(b)) return 1;
  if (wantsNone(a) && wantsNone(b)) return 1;
  return 0.1;
}

const clamp01 = (n: number) => Math.max(0, Math.min(1, n));
const pct = (n: number) => Math.round(clamp01(n) * 100);

/**
 * Deterministic 0..100 compatibility. Facets that cannot be computed (because one
 * side has not answered) are dropped and the remaining weights are renormalised,
 * so a sparse profile scores on what it does have rather than being penalised
 * into the floor.
 */
export function score(viewer: ScoringProfile, target: ScoringProfile, mode: Mode): CompatibilityResult {
  const parts: { facet: Omit<Facet, 'weight'>; weight: number }[] = [];

  // --- shared interests -----------------------------------------------------
  const shared = viewer.interestSlugs.filter((s) => target.interestSlugs.includes(s));
  const union = new Set([...viewer.interestSlugs, ...target.interestSlugs]);
  if (union.size > 0) {
    const jaccard = shared.length / union.size;
    parts.push({
      // Jaccard alone is harsh for people with many interests, so it is eased
      // toward the middle rather than used raw.
      facet: {
        key: 'interests',
        label: 'Shared interests',
        score: pct(Math.sqrt(jaccard)),
        detail:
          shared.length > 0
            ? `${shared.length} in common`
            : 'Nothing in common yet',
      },
      weight: 0.25,
    });
  }

  // --- audit traits ---------------------------------------------------------
  const traitKeys = Object.keys(viewer.traits).filter((k) => k in target.traits);
  if (traitKeys.length > 0) {
    // Weights run -2..2, so the widest possible gap on one trait is 4.
    const similarities = traitKeys.map(
      (k) => 1 - Math.abs((viewer.traits[k] ?? 0) - (target.traits[k] ?? 0)) / 4,
    );
    const mean = similarities.reduce((a, b) => a + b, 0) / similarities.length;
    parts.push({
      facet: {
        key: 'values',
        label: 'Values & temperament',
        score: pct(mean),
        detail: `${traitKeys.length} audit traits compared`,
      },
      weight: 0.3,
    });
  }

  // --- lifestyle ------------------------------------------------------------
  const lifestyle = [
    frequencyAffinity(viewer.drinking, target.drinking),
    frequencyAffinity(viewer.smoking, target.smoking),
    frequencyAffinity(viewer.workout, target.workout),
    kidsAffinity(viewer.kids, target.kids),
  ].filter((v): v is number => v !== null);

  if (lifestyle.length > 0) {
    const mean = lifestyle.reduce((a, b) => a + b, 0) / lifestyle.length;
    parts.push({
      facet: {
        key: 'lifestyle',
        label: 'Lifestyle',
        score: pct(mean),
        detail: `${lifestyle.length} of 4 habits compared`,
      },
      weight: 0.2,
    });
  }

  // --- proximity ------------------------------------------------------------
  if (
    viewer.latitude !== null &&
    viewer.longitude !== null &&
    target.latitude !== null &&
    target.longitude !== null
  ) {
    const km = haversineKm(viewer.latitude, viewer.longitude, target.latitude, target.longitude);
    // Full marks inside 5km, tapering to zero at 100km.
    const proximity = clamp01(1 - Math.max(0, km - 5) / 95);
    parts.push({
      facet: {
        key: 'proximity',
        label: 'Proximity',
        score: pct(proximity),
        detail: km < 1 ? 'Less than a km apart' : `${Math.round(km)} km apart`,
      },
      weight: 0.15,
    });
  }

  // --- cosmic ---------------------------------------------------------------
  let confidence = 0.75;

  if (mode === 'COSMIC') {
    const viewerSign = (viewer.sunSign as Sign | null) ?? sunSignOf(viewer.dateOfBirth);
    const targetSign = (target.sunSign as Sign | null) ?? sunSignOf(target.dateOfBirth);
    const affinity = signAffinity(viewerSign, targetSign);

    const sameElement = elementOf(viewerSign) === elementOf(targetSign);
    parts.push({
      facet: {
        key: 'cosmic',
        label: 'Cosmic affinity',
        score: pct(affinity),
        detail: sameElement
          ? `${viewerSign} and ${targetSign} share the ${elementOf(viewerSign)} element`
          : `${viewerSign} and ${targetSign}`,
      },
      // The lens the user chose should visibly move the number, so cosmic carries
      // the single largest weight when it is switched on.
      weight: 0.35,
    });

    confidence = Math.min(cosmicConfidence(viewer), cosmicConfidence(target));
  }

  // Nothing comparable — neither side has shared interests, audit answers,
  // lifestyle or a location. Returning 0 would render as a confident "0% Match",
  // which reads as "you are incompatible" rather than "we don't know yet", so the
  // caller is told there is no score and falls back to showing distance.
  if (parts.length === 0) {
    return { score: null, mode, facets: [], confidence: 0 };
  }

  const totalWeight = parts.reduce((sum, p) => sum + p.weight, 0);
  const weighted = parts.reduce((sum, p) => sum + p.facet.score * p.weight, 0) / totalWeight;

  const facets: Facet[] = parts.map((p) => ({
    ...p.facet,
    weight: Number((p.weight / totalWeight).toFixed(3)),
  }));

  // Thin inputs should not present as a confident number.
  if (traitKeys.length === 0) confidence = Math.min(confidence, 0.5);

  return { score: Math.round(weighted), mode, facets, confidence: Number(confidence.toFixed(2)) };
}

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

/**
 * Digest of everything the score depends on. Cached rows whose hash still matches
 * are reused; any profile edit on either side changes `updatedAt` and invalidates.
 */
function inputsHash(viewer: ScoringProfile, target: ScoringProfile, mode: Mode): string {
  const material = JSON.stringify([
    mode,
    viewer.updatedAt.toISOString(),
    target.updatedAt.toISOString(),
    viewer.traits,
    target.traits,
    viewer.interestSlugs,
    target.interestSlugs,
  ]);
  return createHash('sha256').update(material).digest('hex');
}

/** Selects everything `score()` needs for a set of users, in one round trip each. */
export async function loadScoringProfiles(userIds: string[]): Promise<Map<string, ScoringProfile>> {
  if (userIds.length === 0) return new Map();

  const [profiles, responses] = await Promise.all([
    prisma.profile.findMany({
      where: { userId: { in: userIds } },
      select: {
        userId: true,
        dateOfBirth: true,
        sunSign: true,
        birthTimeMinutes: true,
        birthLatitude: true,
        latitude: true,
        longitude: true,
        drinking: true,
        smoking: true,
        workout: true,
        kids: true,
        educationLevel: true,
        updatedAt: true,
        interests: { select: { interest: { select: { slug: true } } } },
      },
    }),
    prisma.auditResponse.findMany({
      where: { userId: { in: userIds } },
      select: {
        userId: true,
        question: { select: { trait: true } },
        option: { select: { weight: true } },
      },
    }),
  ]);

  // trait -> mean weight, per user.
  const traitsByUser = new Map<string, Record<string, number[]>>();
  for (const r of responses) {
    const byTrait = traitsByUser.get(r.userId) ?? {};
    (byTrait[r.question.trait] ??= []).push(r.option.weight);
    traitsByUser.set(r.userId, byTrait);
  }

  const map = new Map<string, ScoringProfile>();
  for (const p of profiles) {
    const raw = traitsByUser.get(p.userId) ?? {};
    const traits: Record<string, number> = {};
    for (const [trait, weights] of Object.entries(raw)) {
      traits[trait] = weights.reduce((a, b) => a + b, 0) / weights.length;
    }

    map.set(p.userId, {
      userId: p.userId,
      dateOfBirth: p.dateOfBirth,
      sunSign: p.sunSign,
      birthTimeMinutes: p.birthTimeMinutes,
      birthLatitude: p.birthLatitude,
      latitude: p.latitude,
      longitude: p.longitude,
      drinking: p.drinking,
      smoking: p.smoking,
      workout: p.workout,
      kids: p.kids,
      educationLevel: p.educationLevel,
      interestSlugs: p.interests.map((i) => i.interest.slug),
      traits,
      updatedAt: p.updatedAt,
    });
  }

  return map;
}

/**
 * Scores viewer against many targets, reusing cached rows whose inputs have not
 * changed. Returns a map keyed by target userId.
 */
export async function scoreMany(
  viewerId: string,
  targetIds: string[],
  mode: Mode,
): Promise<Map<string, CompatibilityResult>> {
  const results = new Map<string, CompatibilityResult>();
  if (targetIds.length === 0) return results;

  const profiles = await loadScoringProfiles([viewerId, ...targetIds]);
  const viewer = profiles.get(viewerId);
  if (!viewer) return results;

  const cached = await prisma.compatibility.findMany({
    where: { viewerId, targetId: { in: targetIds }, mode },
  });
  const cacheByTarget = new Map(cached.map((c) => [c.targetId, c]));

  const toWrite: { targetId: string; hash: string; score: number; facets: Facet[] }[] = [];

  for (const targetId of targetIds) {
    const target = profiles.get(targetId);
    if (!target) continue;

    const hash = inputsHash(viewer, target, mode);
    const hit = cacheByTarget.get(targetId);

    if (hit && hit.inputsHash === hash) {
      results.set(targetId, {
        score: hit.score,
        mode,
        facets: hit.facets as unknown as Facet[],
        // Confidence is cheap to recompute and is not worth a column.
        confidence: mode === 'COSMIC' ? Math.min(cosmicConfidence(viewer), cosmicConfidence(target)) : 0.75,
      });
      continue;
    }

    const result = score(viewer, target, mode);
    results.set(targetId, result);

    // Unscorable pairs are not cached: there is nothing to store, and the moment
    // either profile gains an interest or an audit answer the result changes.
    if (result.score !== null) toWrite.push({ targetId, hash, score: result.score, facets: result.facets });
  }

  // Writing the cache must never fail a read path, so it is fire-and-forget with
  // a swallowed error — a miss just means recomputing next time.
  if (toWrite.length > 0) {
    await Promise.all(
      toWrite.map((w) =>
        prisma.compatibility
          .upsert({
            where: { viewerId_targetId_mode: { viewerId, targetId: w.targetId, mode } },
            create: {
              viewerId,
              targetId: w.targetId,
              mode,
              score: w.score,
              facets: w.facets as never,
              inputsHash: w.hash,
            },
            update: {
              score: w.score,
              facets: w.facets as never,
              inputsHash: w.hash,
              computedAt: new Date(),
            },
          })
          .catch(() => undefined),
      ),
    );
  }

  return results;
}

/** Full breakdown for one pair — what the Match Insight screen renders. */
export async function scorePair(
  viewerId: string,
  targetId: string,
  mode: Mode,
): Promise<CompatibilityResult | null> {
  const map = await scoreMany(viewerId, [targetId], mode);
  return map.get(targetId) ?? null;
}
