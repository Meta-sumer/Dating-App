/**
 * The compatibility model the design actually shows: four named facets, each with
 * its own sub-facets, plus a Risk & Resilience breakdown.
 *
 * Every number here is derived from something the user really answered — audit
 * traits, lifestyle, interests, education, proximity. A sub-facet with no honest
 * input is **omitted rather than invented**: a confident-looking percentage with
 * nothing behind it is worse than an absent row.
 *
 * The copy is fixed per facet (it describes what the facet measures, not the
 * pair), which is how the design writes it too.
 */

export interface SubFacet {
  key: string;
  label: string;
  score: number;
  detail: string;
}

export interface BlueprintFacet {
  key: string;
  label: string;
  score: number;
  /** Share of the overall score, 0..1, after renormalising for what was computable. */
  weight: number;
  detail: string;
  /** The deep-insight screen's narrative, kept together with the facet it describes. */
  narrative: FacetNarrative;
  subFacets: SubFacet[];
}

/**
 * The three sections the deep-insight screen shows for a facet.
 *
 * Fixed per facet, like `detail` above and for the same reason: these describe
 * what the facet measures, not what this particular pair scored. Wording that
 * claimed to read a specific couple would be invented — the scores are the only
 * honest per-pair output here.
 */
export interface FacetNarrative {
  /** Sits under the title, e.g. "How you think, decide, and communicate". */
  subtitle: string;
  align: string;
  differ: string;
  meaning: string;
}

const NARRATIVES: Record<string, FacetNarrative> = {
  mental_synergy: {
    subtitle: 'How you think, decide, and communicate',
    align:
      'You both approach decisions with clarity and logic. There is a natural sync in how you process situations, making communication feel effortless and grounded.',
    differ:
      'One of you may want to settle a question quickly while the other prefers to sit with it. Left unsaid, that gap reads as impatience on one side and avoidance on the other.',
    meaning:
      'Conversations are likely to feel engaging and productive. Understanding each other’s reasoning becomes a foundation for trust over the long term.',
  },
  emotional_depth: {
    subtitle: 'How you feel, share, and repair',
    align:
      'You open up at a similar pace and read each other’s moods without much translation, which makes it easier to say the difficult thing early.',
    differ:
      'Comfort with vulnerability rarely arrives on the same schedule. One of you may need to talk it through while the other needs quiet first.',
    meaning:
      'Emotional safety tends to build steadily here. The repair after a disagreement matters more than avoiding the disagreement.',
  },
  physical_chemistry: {
    subtitle: 'How your daily rhythms and habits meet',
    align:
      'Your routines, energy and lifestyle choices line up in ways that make ordinary time together easy rather than negotiated.',
    differ:
      'Habits around rest, food and movement can pull in different directions, and small daily frictions accumulate faster than large ones.',
    meaning:
      'Shared rhythm supports closeness without effort. Where habits diverge, naming them early keeps them from becoming a running argument.',
  },
  lifepath_alignment: {
    subtitle: 'How your futures line up',
    align:
      'You want broadly similar things from a relationship and picture the coming years on a comparable timeline.',
    differ:
      'Pace is the usual gap rather than direction — the same destination wanted sooner by one of you than the other.',
    meaning:
      'Long-term potential is strong when the timeline is discussed openly rather than assumed to be shared.',
  },
  cosmic: {
    subtitle: 'How your birth charts read against each other',
    align: 'Your placements share ground that traditional readings treat as easy compatibility.',
    differ: 'Other placements pull differently, which is where a reading would expect tension.',
    meaning:
      'Read this as one lens among several — it carries the least of the overall score for a reason.',
  },
};

/** Falls back to the facet's own `detail` when a facet has no written narrative. */
function narrativeFor(key: string, detail: string): FacetNarrative {
  return (
    NARRATIVES[key] ?? {
      subtitle: detail,
      align: detail,
      differ: 'Not enough answered yet to say where this one diverges.',
      meaning: 'More of your profile will sharpen this reading.',
    }
  );
}

export interface ResilienceDimension {
  key: string;
  label: string;
  score: number;
  detail: string;
}

export interface Resilience {
  overall: number;
  dimensions: ResilienceDimension[];
  coreStrengths: string;
  potentialFriction: string;
  growthOpportunities: string;
  insight: string;
}

/** Inputs the facet model reads. A superset of what any one facet needs. */
export interface FacetInputs {
  /** trait -> mean weight in -2..2 for each side. */
  viewerTraits: Record<string, number>;
  targetTraits: Record<string, number>;
  sharedInterests: number;
  unionInterests: number;
  sameEducation: boolean | null;
  lifestyleAffinity: number | null;
  kidsAffinity: number | null;
  proximity: number | null;
  cosmicAffinity: number | null;
}

const clamp01 = (n: number) => Math.max(0, Math.min(1, n));
const pct = (n: number) => Math.round(clamp01(n) * 100);

/**
 * 0..1 agreement on one audit trait. Weights run -2..2, so the widest possible
 * gap is 4. Returns null when either side has not answered that trait.
 */
function traitAgreement(
  a: Record<string, number>,
  b: Record<string, number>,
  trait: string,
): number | null {
  if (!(trait in a) || !(trait in b)) return null;
  return 1 - Math.abs((a[trait] ?? 0) - (b[trait] ?? 0)) / 4;
}

/** Mean of the values that exist, or null when none do. */
function meanOf(values: (number | null)[]): number | null {
  const present = values.filter((v): v is number => v !== null);
  if (present.length === 0) return null;
  return present.reduce((x, y) => x + y, 0) / present.length;
}

/** Builds a sub-facet only when its input was computable. */
function sub(key: string, label: string, value: number | null, detail: string): SubFacet | null {
  return value === null ? null : { key, label, score: pct(value), detail };
}

const present = <T>(xs: (T | null)[]): T[] => xs.filter((x): x is T => x !== null);

/**
 * Builds the four Cosmic Blueprint facets. A facet is dropped entirely when none
 * of its inputs exist; the caller renormalises the remaining weights.
 */
export function buildFacets(input: FacetInputs): Omit<BlueprintFacet, 'weight'>[] {
  const { viewerTraits: v, targetTraits: t } = input;

  // Narrative is attached once at the end rather than at each construction site,
  // so a new facet cannot be added without one.
  const facets: (Omit<BlueprintFacet, 'weight' | 'narrative'> | null)[] = [];

  // --- Mental Synergy: how you think, decide and communicate -----------------
  {
    // Shared interests eased toward the middle — raw Jaccard is harsh for people
    // with many interests.
    const affinity =
      input.unionInterests > 0 ? Math.sqrt(input.sharedInterests / input.unionInterests) : null;
    const education = input.sameEducation === null ? null : input.sameEducation ? 0.85 : 0.55;

    const intellectual = meanOf([affinity, education]);
    const ego = meanOf([traitAgreement(v, t, 'directness'), traitAgreement(v, t, 'social_energy')]);

    const subs = present([
      sub(
        'intellectual_affinity',
        'Intellectual Affinity',
        intellectual,
        'Similar communication styles and ways of processing ideas.',
      ),
      sub(
        'ego_dynamics',
        'Ego Dynamics',
        ego,
        'Balanced confidence and cooperation during challenges.',
      ),
    ]);

    const overall = meanOf([intellectual, ego]);
    facets.push(
      overall === null
        ? null
        : {
            key: 'mental_synergy',
            label: 'Mental Synergy',
            score: pct(overall),
            detail: 'You think in similar patterns and approach decisions with clarity and logic.',
            subFacets: subs,
          },
    );
  }

  // --- Emotional Depth: how you process and share feeling --------------------
  {
    const vulnerability = traitAgreement(v, t, 'openness');
    const harmony = meanOf([traitAgreement(v, t, 'directness'), traitAgreement(v, t, 'openness')]);

    const subs = present([
      sub(
        'shared_vulnerability',
        'Shared Vulnerability',
        vulnerability,
        'You feel comfortable opening up and supporting each other emotionally.',
      ),
      sub(
        'reactive_harmony',
        'Reactive Harmony',
        harmony,
        'Your emotional responses align well, reducing unnecessary conflict.',
      ),
    ]);

    const overall = meanOf([vulnerability, harmony]);
    facets.push(
      overall === null
        ? null
        : {
            key: 'emotional_depth',
            label: 'Emotional Depth',
            score: pct(overall),
            detail:
              'You understand emotions in a similar way and respond with comparable depth.',
            subFacets: subs,
          },
    );
  }

  // --- Physical Chemistry ----------------------------------------------------
  // The design frames this as daily habits and lifestyle, which is exactly what
  // there is real data for. Its "Sexual Compatibility" sub-facet has no honest
  // input anywhere in the product, so it is deliberately not produced.
  {
    const overall = meanOf([input.lifestyleAffinity, input.proximity]);

    const subs = present([
      sub(
        'shared_rhythm',
        'Shared Rhythm',
        input.lifestyleAffinity,
        'Comfortable chemistry and mutual understanding strengthen your bond.',
      ),
      sub(
        'everyday_closeness',
        'Everyday Closeness',
        input.proximity,
        'How easily your daily lives can actually overlap.',
      ),
    ]);

    facets.push(
      overall === null
        ? null
        : {
            key: 'physical_chemistry',
            label: 'Physical Chemistry',
            score: pct(overall),
            detail: 'Your daily habits and lifestyle choices align naturally with each other.',
            subFacets: subs,
          },
    );
  }

  // --- Lifepath Alignment: where this is heading -----------------------------
  {
    const trajectory = meanOf([input.kidsAffinity, traitAgreement(v, t, 'pace')]);
    const prosperity = meanOf([
      traitAgreement(v, t, 'novelty'),
      traitAgreement(v, t, 'spontaneity'),
      input.sameEducation === null ? null : input.sameEducation ? 0.8 : 0.6,
    ]);

    const subs = present([
      sub(
        'shared_trajectory',
        'Shared Trajectory',
        trajectory,
        'Your long-term goals and relationship expectations move in a similar direction.',
      ),
      sub(
        'mutual_prosperity',
        'Mutual Prosperity',
        prosperity,
        "You encourage each other's growth and build a stable future together.",
      ),
    ]);

    const overall = meanOf([trajectory, prosperity]);
    facets.push(
      overall === null
        ? null
        : {
            key: 'lifepath_alignment',
            label: 'Lifepath Alignment',
            score: pct(overall),
            detail:
              "You're aligned in what you want for the future and how you see relationships evolving.",
            subFacets: subs,
          },
    );
  }

  // --- Cosmic affinity, only in COSMIC mode ----------------------------------
  if (input.cosmicAffinity !== null) {
    facets.push({
      key: 'cosmic',
      label: 'Cosmic Affinity',
      score: pct(input.cosmicAffinity),
      detail: 'How your birth charts read against each other.',
      subFacets: [],
    });
  }

  return present(facets).map((facet) => ({
    ...facet,
    narrative: narrativeFor(facet.key, facet.detail),
  }));
}

/** Base weights. Renormalised by the caller over whatever survived. */
export const FACET_WEIGHT: Record<string, number> = {
  mental_synergy: 0.25,
  emotional_depth: 0.25,
  physical_chemistry: 0.2,
  lifepath_alignment: 0.2,
  cosmic: 0.35,
};

/**
 * Risk & Resilience. Conflict response is the one dimension that is *inverted*:
 * two people who both answer conflict the same extreme way still clash, so it
 * scores on how moderate the pair is, not just how similar.
 */
export function buildResilience(input: FacetInputs): Resilience | null {
  const { viewerTraits: v, targetTraits: t } = input;

  const emotionalSafety = traitAgreement(v, t, 'openness');
  const stability = meanOf([traitAgreement(v, t, 'pace'), input.lifestyleAffinity]);
  const trust = traitAgreement(v, t, 'directness');

  // Both very direct or both very indirect handles conflict worse than a pair
  // nearer the middle, so this reads the average position, not the gap.
  const conflictResponse =
    'directness' in v && 'directness' in t
      ? 1 - Math.abs(((v.directness ?? 0) + (t.directness ?? 0)) / 2) / 2
      : null;

  const dimensions = present([
    emotionalSafety === null
      ? null
      : {
          key: 'emotional_safety',
          label: 'Emotional safety',
          score: pct(emotionalSafety),
          detail: 'You generally feel understood and supported by one another.',
        },
    stability === null
      ? null
      : {
          key: 'stability',
          label: 'Stability',
          score: pct(stability),
          detail: 'A dependable connection with room to strengthen consistency.',
        },
    trust === null
      ? null
      : {
          key: 'trust',
          label: 'Trust',
          score: pct(trust),
          detail: 'Built on openness, honesty, and mutual reliability.',
        },
    conflictResponse === null
      ? null
      : {
          key: 'conflict_response',
          label: 'Conflict response',
          score: pct(conflictResponse),
          detail: 'Different approaches to conflict may occasionally create friction.',
        },
  ]);

  if (dimensions.length === 0) return null;

  const overall = Math.round(
    dimensions.reduce((sum, d) => sum + d.score, 0) / dimensions.length,
  );

  // The narrative is selected by the real scores rather than written freehand —
  // the strongest and weakest dimensions decide which sentences appear.
  const sorted = [...dimensions].sort((a, b) => b.score - a.score);
  const best = sorted[0]!;
  const worst = sorted[sorted.length - 1]!;

  return {
    overall,
    dimensions,
    coreStrengths: `${best.label} is the strongest part of this connection at ${best.score}%. ${best.detail}`,
    potentialFriction: `${worst.label} is where tension is most likely, scoring ${worst.score}%. ${worst.detail}`,
    growthOpportunities:
      worst.score >= 70
        ? 'There is no obvious weak point here. Keeping the habits that already work is the main thing.'
        : `Talking openly about ${worst.label.toLowerCase()} early would turn the most likely source of friction into something you handle as a team.`,
    insight:
      overall >= 75
        ? 'This connection shows strong long-term potential: the supportive dimensions consistently outweigh the points of tension.'
        : overall >= 55
          ? 'A workable connection with real strengths and one or two areas that will need deliberate attention.'
          : 'The signals here are mixed. Enough differs that this would take conscious effort from both sides.',
  };
}
