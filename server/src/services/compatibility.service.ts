import { prisma } from '../lib/prisma';
import { cosmicConfidence, signAffinity, sunSignOf, type Sign } from '../lib/zodiac';
import {
  FACET_WEIGHT,
  buildFacets,
  buildResilience,
  type BlueprintFacet,
  type FacetInputs,
  type Resilience,
} from './facets';

export type Mode = 'TERRA' | 'COSMIC';

/**
 * A short phrase for the dimension this pair scores highest on — the design's
 * tile straplines ("Emotionally grounded", "High chemistry match").
 *
 * Derived from the facets rather than written per person: the phrase names what
 * the pair actually has in common, so a card cannot claim a quality the score
 * does not support. Null when nothing could be computed.
 */
/**
 * Keyed on **sub**-facets, not facets, because only sub-facets correspond to
 * something actually measured.
 *
 * A facet is a mean over whichever sub-facets could be computed, so naming the
 * facet would claim more than the data supports: two people with no lifestyle
 * answers who happen to live on the same street score 100 on Physical
 * Chemistry, and a card reading "Similar lifestyle" there is simply false. The
 * sub-facet that carried the score is the honest thing to name.
 */
const STRAPLINE: Record<string, string> = {
  intellectual_affinity: 'Thinks like you',
  ego_dynamics: 'Easy together',
  shared_vulnerability: 'Emotionally open',
  reactive_harmony: 'Handles conflict well',
  shared_rhythm: 'Similar lifestyle',
  everyday_closeness: 'Lives nearby',
  shared_trajectory: 'Wants the same things',
  mutual_prosperity: 'Growing the same way',
  cosmic: 'Cosmic alignment',
};

/** Below this it is not a strength, and calling it one would be a small lie. */
const STRAPLINE_FLOOR = 60;

/**
 * How many distinct things must actually have been measured before a headline
 * percentage is published.
 *
 * A facet is a mean over whichever sub-facets could be computed, so a pair with
 * one measured signal scores on that signal alone: two people who share nothing
 * but a postcode came out at "100% Match". A percentage claims a precision the
 * inputs do not have, so below this floor the score is withheld rather than
 * invented — the card falls back to distance, which is true.
 *
 * The facets themselves are still returned: the Blueprint screen shows what was
 * measured and is honest at any depth. It is the single number that overclaims.
 */
const MIN_MEASURED_SIGNALS = 3;

/** Distinct measured inputs behind a score. A facet with no sub-facets is one. */
export function measuredSignals(facets: BlueprintFacet[]): number {
  return facets.reduce((n, f) => n + Math.max(1, f.subFacets.length), 0);
}

/**
 * The phrase for the strongest thing this pair has going, or null when nothing
 * clears the floor.
 */
export function straplineFor(facets: BlueprintFacet[]): string | null {
  // Flattened so a strong sub-facet inside a middling facet can still win — the
  // tile has one line, and it should spend it on the best true thing.
  const candidates = facets.flatMap((f) =>
    f.subFacets.length > 0 ? f.subFacets : [{ key: f.key, score: f.score }],
  );

  let best: { key: string; score: number } | null = null;
  for (const c of candidates) {
    if (c.score < STRAPLINE_FLOOR) continue;
    if (!STRAPLINE[c.key]) continue;
    // Ties resolve to the first, which keeps the phrase stable across requests.
    if (best === null || c.score > best.score) best = c;
  }

  return best === null ? null : STRAPLINE[best.key] ?? null;
}

export interface CompatibilityResult {
  /** 0..100, or null when there was nothing comparable to score on. */
  score: number | null;
  mode: Mode;
  /** The strongest dimension, phrased for a tile. Null when nothing scored. */
  strapline: string | null;
  facets: BlueprintFacet[];
  /** Null when no dimension could be computed. */
  resilience: Resilience | null;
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
 * Deterministic 0..100 compatibility, shaped as the design's Cosmic Blueprint:
 * four named facets with sub-facets, plus a Risk & Resilience breakdown.
 *
 * Facets that cannot be computed (because one side has not answered) are dropped
 * and the remaining weights renormalised, so a sparse profile scores on what it
 * does have rather than being pushed to the floor.
 */
export function score(viewer: ScoringProfile, target: ScoringProfile, mode: Mode): CompatibilityResult {
  const sharedInterests = viewer.interestSlugs.filter((s) => target.interestSlugs.includes(s)).length;
  const unionInterests = new Set([...viewer.interestSlugs, ...target.interestSlugs]).size;

  const lifestyleAffinity = meanOrNull([
    frequencyAffinity(viewer.drinking, target.drinking),
    frequencyAffinity(viewer.smoking, target.smoking),
    frequencyAffinity(viewer.workout, target.workout),
  ]);

  const proximity =
    viewer.latitude !== null &&
    viewer.longitude !== null &&
    target.latitude !== null &&
    target.longitude !== null
      ? clamp01(
          1 -
            Math.max(
              0,
              haversineKm(viewer.latitude, viewer.longitude, target.latitude, target.longitude) - 5,
            ) /
              95,
        )
      : null;

  let confidence = 0.75;
  let cosmicAffinity: number | null = null;

  if (mode === 'COSMIC') {
    const viewerSign = (viewer.sunSign as Sign | null) ?? sunSignOf(viewer.dateOfBirth);
    const targetSign = (target.sunSign as Sign | null) ?? sunSignOf(target.dateOfBirth);
    cosmicAffinity = signAffinity(viewerSign, targetSign);
    confidence = Math.min(cosmicConfidence(viewer), cosmicConfidence(target));
  }

  const inputs: FacetInputs = {
    viewerTraits: viewer.traits,
    targetTraits: target.traits,
    sharedInterests,
    unionInterests,
    sameEducation:
      viewer.educationLevel === null || target.educationLevel === null
        ? null
        : viewer.educationLevel === target.educationLevel,
    lifestyleAffinity,
    kidsAffinity: kidsAffinity(viewer.kids, target.kids),
    proximity,
    cosmicAffinity,
  };

  const built = buildFacets(inputs);

  if (built.length === 0) {
    return { score: null, mode, strapline: null, facets: [], resilience: null, confidence: 0 };
  }

  const totalWeight = built.reduce((sum, f) => sum + (FACET_WEIGHT[f.key] ?? 0.2), 0);
  const facets: BlueprintFacet[] = built.map((f) => ({
    ...f,
    weight: Number(((FACET_WEIGHT[f.key] ?? 0.2) / totalWeight).toFixed(3)),
  }));

  const weighted = facets.reduce((sum, f) => sum + f.score * f.weight, 0);

  // No audit answers means the temperament half of every facet is missing, so the
  // number should not present as confident.
  if (Object.keys(viewer.traits).length === 0 || Object.keys(target.traits).length === 0) {
    confidence = Math.min(confidence, 0.5);
  }

  // Thin inputs keep their facets and their strapline — both name only what was
  // measured — but lose the headline number. See MIN_MEASURED_SIGNALS.
  const signals = measuredSignals(facets);

  return {
    score: signals < MIN_MEASURED_SIGNALS ? null : Math.round(weighted),
    mode,
    strapline: straplineFor(facets),
    facets,
    resilience: buildResilience(inputs),
    confidence: Number(confidence.toFixed(2)),
  };
}

/** Mean of the values that exist, or null when none do. */
function meanOrNull(values: (number | null)[]): number | null {
  const present = values.filter((v): v is number => v !== null);
  if (present.length === 0) return null;
  return present.reduce((a, b) => a + b, 0) / present.length;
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
 * Scores viewer against many targets. Returns a map keyed by target userId.
 *
 * There is deliberately no cache here. Scoring is a few dozen arithmetic
 * operations over profiles that are already loaded, while caching it cost a
 * findMany plus an upsert per pair — strictly more database work than just
 * computing. The `Compatibility` table is left unused rather than made to slow
 * the hot path down.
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

  for (const targetId of targetIds) {
    const target = profiles.get(targetId);
    if (target) results.set(targetId, score(viewer, target, mode));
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
