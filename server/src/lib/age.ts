export const MIN_AGE = 18;

export function ageFromDob(dob: Date, now = new Date()): number {
  let age = now.getUTCFullYear() - dob.getUTCFullYear();
  const monthDiff = now.getUTCMonth() - dob.getUTCMonth();
  if (monthDiff < 0 || (monthDiff === 0 && now.getUTCDate() < dob.getUTCDate())) {
    age -= 1;
  }
  return age;
}

/**
 * Converts an age window into a date-of-birth window so the filter can run as
 * an indexed range scan in SQL instead of computing an age per row.
 *
 * Someone is `maxAge` until the day before their `maxAge + 1` birthday, hence
 * the exclusive lower bound.
 */
export function dobRangeForAges(minAge: number, maxAge: number, now = new Date()) {
  const youngest = new Date(
    Date.UTC(now.getUTCFullYear() - minAge, now.getUTCMonth(), now.getUTCDate()),
  );
  const oldest = new Date(
    Date.UTC(now.getUTCFullYear() - maxAge - 1, now.getUTCMonth(), now.getUTCDate() + 1),
  );
  return { gte: oldest, lte: youngest };
}
