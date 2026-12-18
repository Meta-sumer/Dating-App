import { SIGNS, type Sign } from './zodiac';

/**
 * The three placements the design's profile chips show — Sun, Moon, Rising —
 * plus the Vedic nakshatra.
 *
 * `zodiac.ts` deliberately stops at the sun sign, which needs nothing but a
 * date. Moon and Rising need real positions, so this module computes them:
 * a truncated Meeus lunar series (good to roughly 0.3°, against a 30° sign and
 * a 13°20' nakshatra) and the standard ascendant formula from local sidereal
 * time. No ephemeris dependency, and no precision claimed that the inputs do
 * not support — see `precision` on the result.
 *
 * The Sun and Moon signs here are *tropical*, matching the Western sun sign the
 * rest of the app already shows. The nakshatra is *sidereal*, because that is
 * the only frame it exists in; the Lahiri ayanamsa converts between them.
 */

const RAD = Math.PI / 180;
const sin = (deg: number) => Math.sin(deg * RAD);
const cos = (deg: number) => Math.cos(deg * RAD);
const tan = (deg: number) => Math.tan(deg * RAD);

/** Normalises any angle into [0, 360). */
const norm = (deg: number) => ((deg % 360) + 360) % 360;

export const NAKSHATRAS = [
  'Ashwini',
  'Bharani',
  'Krittika',
  'Rohini',
  'Mrigashira',
  'Ardra',
  'Punarvasu',
  'Pushya',
  'Ashlesha',
  'Magha',
  'Purva Phalguni',
  'Uttara Phalguni',
  'Hasta',
  'Chitra',
  'Swati',
  'Vishakha',
  'Anuradha',
  'Jyeshtha',
  'Mula',
  'Purva Ashadha',
  'Uttara Ashadha',
  'Shravana',
  'Dhanishta',
  'Shatabhisha',
  'Purva Bhadrapada',
  'Uttara Bhadrapada',
  'Revati',
] as const;

export type Nakshatra = (typeof NAKSHATRAS)[number];

/** 360 / 27 — each nakshatra's width in degrees. */
const NAKSHATRA_ARC = 360 / 27;

/** Julian Day for a UTC instant. */
export function julianDay(utc: Date): number {
  return utc.getTime() / 86_400_000 + 2440587.5;
}

/** Julian centuries since J2000.0. */
const centuries = (jd: number) => (jd - 2451545.0) / 36525;

/** Apparent geocentric longitude of the Sun. Meeus ch. 25, ~0.01°. */
export function sunLongitude(jd: number): number {
  const t = centuries(jd);
  const l0 = 280.46646 + 36000.76983 * t + 0.0003032 * t * t;
  const m = 357.52911 + 35999.05029 * t - 0.0001537 * t * t;
  const c =
    (1.914602 - 0.004817 * t - 0.000014 * t * t) * sin(m) +
    (0.019993 - 0.000101 * t) * sin(2 * m) +
    0.000289 * sin(3 * m);
  return norm(l0 + c);
}

/**
 * Geocentric longitude of the Moon. Meeus ch. 47, keeping the terms above
 * ~0.03° — the residual is around 0.2–0.3°, which only matters within about
 * half an hour of a sign or nakshatra boundary.
 */
export function moonLongitude(jd: number): number {
  const t = centuries(jd);

  const lp = 218.3164477 + 481267.88123421 * t - 0.0015786 * t * t;
  const d = 297.8501921 + 445267.1114034 * t - 0.0018819 * t * t;
  const m = 357.5291092 + 35999.0502909 * t - 0.0001536 * t * t;
  const mp = 134.9633964 + 477198.8675055 * t + 0.0087414 * t * t;
  const f = 93.272095 + 483202.0175233 * t - 0.0036539 * t * t;

  // Table 47.A, written as +coefficient·sin(argument) throughout. The commonly
  // quoted short form gives the second term as −1.274·sin(M′−2D), which is the
  // same thing with the argument reversed — do not mix the two conventions.
  const correction =
    6.289 * sin(mp) +
    1.274 * sin(2 * d - mp) +
    0.658 * sin(2 * d) +
    0.214 * sin(2 * mp) -
    0.186 * sin(m) -
    0.114 * sin(2 * f) +
    0.059 * sin(2 * d - 2 * mp) +
    0.057 * sin(2 * d - m - mp) +
    0.053 * sin(2 * d + mp) +
    0.046 * sin(2 * d - m) +
    0.041 * sin(mp - m) -
    0.035 * sin(d) -
    0.031 * sin(m + mp) +
    0.015 * sin(2 * d - 2 * f) -
    0.013 * sin(mp + 2 * f) +
    0.011 * sin(mp - 2 * f) +
    0.011 * sin(4 * d - mp) +
    0.01 * sin(3 * mp);

  return norm(lp + correction);
}

/** Mean obliquity of the ecliptic. */
const obliquity = (jd: number) => 23.439291 - 0.0130042 * centuries(jd);

/** Greenwich mean sidereal time in degrees. Meeus 12.4. */
export function gmst(jd: number): number {
  const t = centuries(jd);
  return norm(
    280.46061837 +
      360.98564736629 * (jd - 2451545.0) +
      0.000387933 * t * t -
      (t * t * t) / 38_710_000,
  );
}

/**
 * Ecliptic longitude of the ascendant — the degree rising on the eastern
 * horizon. `longitudeEast` is positive east of Greenwich, matching the
 * coordinates the app stores.
 *
 * Undefined inside the polar circles, where the ecliptic can fail to cross the
 * horizon at all; callers get null there rather than a number that means
 * nothing.
 */
export function ascendant(jd: number, latitude: number, longitudeEast: number): number | null {
  if (Math.abs(latitude) > 66.5) return null;

  const lst = norm(gmst(jd) + longitudeEast);
  const eps = obliquity(jd);

  const y = cos(lst);
  const x = -(sin(lst) * cos(eps) + tan(latitude) * sin(eps));

  return norm(Math.atan2(y, x) / RAD);
}

/**
 * Lahiri ayanamsa — the offset between the tropical and sidereal zodiacs.
 * 23°51'11" at J2000.0, precessing at the IAU rate. Linear is accurate to a few
 * arcseconds across any birth date this app will see.
 */
export function ayanamsa(jd: number): number {
  return 23.853 + ((jd - 2451545.0) / 365.25) * (50.2388475 / 3600);
}

/** Tropical longitude → sign. Aries starts at 0°. */
export function signAt(longitude: number): Sign {
  const fromAries = Math.floor(norm(longitude) / 30);
  const index = (SIGNS.indexOf('Aries') + fromAries) % 12;
  return SIGNS[index]!;
}

export interface ChartInput {
  /** The stored @db.Date — UTC midnight of the birth day. */
  dateOfBirth: Date;
  /** Minutes past midnight *local to the birth place*, or null if unknown. */
  birthTimeMinutes: number | null;
  birthLatitude: number | null;
  birthLongitude: number | null;
  /**
   * The birth place's UTC offset in minutes. Null falls back to mean solar time
   * from the longitude, which is what a civil timezone approximates — off by up
   * to about an hour at the edge of a wide zone.
   */
  birthTzOffsetMinutes: number | null;
}

export interface Chart {
  sun: Sign;
  moon: Sign | null;
  rising: Sign | null;
  nakshatra: Nakshatra | null;
  /** 1..4 — the quarter of the nakshatra the Moon sits in. */
  nakshatraPada: number | null;
  /**
   * `exact` needs a birth time; without one the Moon is placed at local noon
   * (it moves ~13°/day, so the sign is right about 60% of the time) and there
   * is no ascendant at all.
   */
  precision: 'exact' | 'approximate';
}

/**
 * Resolves the birth moment to a UTC instant.
 *
 * Without a stored offset, longitude/15 gives local mean time. That is the
 * honest fallback: civil timezones are built around it, and the error is
 * bounded by the width of the zone.
 */
function birthInstant(input: ChartInput): { jd: number; hasTime: boolean } {
  const minutes = input.birthTimeMinutes;
  const hasTime = minutes !== null;

  // Noon rather than midnight when the time is unknown: it is the middle of the
  // day, so it minimises the worst-case error instead of doubling it.
  const localMinutes = hasTime ? minutes : 12 * 60;

  const offset =
    input.birthTzOffsetMinutes ??
    (input.birthLongitude !== null ? Math.round((input.birthLongitude / 15) * 60) : 0);

  const utcMs = input.dateOfBirth.getTime() + (localMinutes - offset) * 60_000;
  return { jd: julianDay(new Date(utcMs)), hasTime };
}

export function chartFor(input: ChartInput): Chart {
  const { jd, hasTime } = birthInstant(input);

  const moonTropical = moonLongitude(jd);
  const moonSidereal = norm(moonTropical - ayanamsa(jd));
  const nakshatraIndex = Math.floor(moonSidereal / NAKSHATRA_ARC);

  const canRise = hasTime && input.birthLatitude !== null && input.birthLongitude !== null;
  const risingLongitude = canRise
    ? ascendant(jd, input.birthLatitude!, input.birthLongitude!)
    : null;

  return {
    sun: signAt(sunLongitude(jd)),
    moon: signAt(moonTropical),
    rising: risingLongitude === null ? null : signAt(risingLongitude),
    nakshatra: NAKSHATRAS[nakshatraIndex] ?? null,
    nakshatraPada: Math.floor((moonSidereal % NAKSHATRA_ARC) / (NAKSHATRA_ARC / 4)) + 1,
    precision: hasTime ? 'exact' : 'approximate',
  };
}
