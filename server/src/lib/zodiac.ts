/**
 * Western zodiac helpers backing the app's COSMIC discovery mode.
 *
 * This is deliberately sun-sign only. A real natal chart needs an ephemeris and
 * an exact birth time and place; what the product surfaces is an affinity hint,
 * so a documented approximation beats a dependency that implies more precision
 * than the inputs justify. Birth time and place are still collected and stored —
 * they are what a fuller implementation would need — and `birthTimeMinutes`
 * feeds the confidence value below rather than the sign itself.
 */

export const SIGNS = [
  'Capricorn',
  'Aquarius',
  'Pisces',
  'Aries',
  'Taurus',
  'Gemini',
  'Cancer',
  'Leo',
  'Virgo',
  'Libra',
  'Scorpio',
  'Sagittarius',
] as const;

export type Sign = (typeof SIGNS)[number];

/** Each sign paired with the inclusive last (month, day) of its window. */
const BOUNDARIES: { sign: Sign; lastMonth: number; lastDay: number }[] = [
  { sign: 'Capricorn', lastMonth: 1, lastDay: 19 },
  { sign: 'Aquarius', lastMonth: 2, lastDay: 18 },
  { sign: 'Pisces', lastMonth: 3, lastDay: 20 },
  { sign: 'Aries', lastMonth: 4, lastDay: 19 },
  { sign: 'Taurus', lastMonth: 5, lastDay: 20 },
  { sign: 'Gemini', lastMonth: 6, lastDay: 20 },
  { sign: 'Cancer', lastMonth: 7, lastDay: 22 },
  { sign: 'Leo', lastMonth: 8, lastDay: 22 },
  { sign: 'Virgo', lastMonth: 9, lastDay: 22 },
  { sign: 'Libra', lastMonth: 10, lastDay: 22 },
  { sign: 'Scorpio', lastMonth: 11, lastDay: 21 },
  { sign: 'Sagittarius', lastMonth: 12, lastDay: 21 },
];

/** Sun sign for a birth date. Dates after 21 Dec wrap back to Capricorn. */
export function sunSignOf(date: Date): Sign {
  const month = date.getUTCMonth() + 1;
  const day = date.getUTCDate();

  for (const { sign, lastMonth, lastDay } of BOUNDARIES) {
    if (month < lastMonth || (month === lastMonth && day <= lastDay)) return sign;
  }

  return 'Capricorn';
}

/** Fire, Earth, Air, Water — repeating every four signs from Aries. */
export const ELEMENTS = ['Fire', 'Earth', 'Air', 'Water'] as const;
export type Element = (typeof ELEMENTS)[number];

const ELEMENT_BY_SIGN: Record<Sign, Element> = {
  Aries: 'Fire',
  Leo: 'Fire',
  Sagittarius: 'Fire',
  Taurus: 'Earth',
  Virgo: 'Earth',
  Capricorn: 'Earth',
  Gemini: 'Air',
  Libra: 'Air',
  Aquarius: 'Air',
  Cancer: 'Water',
  Scorpio: 'Water',
  Pisces: 'Water',
};

export const elementOf = (sign: Sign): Element => ELEMENT_BY_SIGN[sign];

/** Cardinal, Fixed, Mutable — the sign's modality. */
const MODALITIES = ['Cardinal', 'Fixed', 'Mutable'] as const;
export type Modality = (typeof MODALITIES)[number];

export function modalityOf(sign: Sign): Modality {
  // Aries is Cardinal and the cycle repeats every three signs from there.
  const fromAries = (SIGNS.indexOf(sign) - SIGNS.indexOf('Aries') + 12) % 12;
  return MODALITIES[fromAries % 3] ?? 'Cardinal';
}

/**
 * 0..1 affinity between two sun signs, from the conventional aspect rules:
 * same element and trines are harmonious, oppositions are workable, squares are
 * friction. Deterministic and symmetric — `affinity(a, b) === affinity(b, a)`.
 */
export function signAffinity(a: Sign, b: Sign): number {
  const separation = Math.abs(SIGNS.indexOf(a) - SIGNS.indexOf(b));
  // Signs sit on a circle, so 10 apart is really 2 apart.
  const aspect = Math.min(separation, 12 - separation);

  switch (aspect) {
    case 0:
      return 0.85; // conjunction — alike, occasionally too alike
    case 4:
      return 1.0; // trine — same element
    case 2:
      return 0.8; // sextile
    case 6:
      return 0.7; // opposition — complementary
    case 3:
      return 0.4; // square — friction
    case 5:
      return 0.5; // quincunx
    default:
      return 0.6;
  }
}

/**
 * How much to trust a cosmic reading, 0..1. Without a birth time the chart is
 * a date-only approximation, which the design already warns about on the birth
 * step ("Without an exact time, your cosmic mode accuracy is limited").
 */
export function cosmicConfidence(input: {
  birthTimeMinutes: number | null;
  birthLatitude: number | null;
}): number {
  let confidence = 0.5;
  if (input.birthTimeMinutes !== null) confidence += 0.35;
  if (input.birthLatitude !== null) confidence += 0.15;
  return Math.min(1, confidence);
}
