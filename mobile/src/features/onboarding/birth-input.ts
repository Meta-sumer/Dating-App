/**
 * Parsing and display for hand-typed birth dates and times.
 *
 * Shared because two flows collect exactly these fields — your own details in
 * onboarding, and a partner's in couple mode — and a second copy of the date
 * validation is a second chance to accept 31 February.
 */

/** `HHMM` digits → `HH:MM` for display. */
export function formatTime(digits: string): string {
  const h = digits.slice(0, 2);
  const m = digits.slice(2, 4);
  return [h, m].filter(Boolean).join(':');
}

/** `HHMM` → minutes past midnight, or null when incomplete or out of range. */
export function toMinutes(digits: string): number | null {
  if (digits.length !== 4) return null;
  const h = Number(digits.slice(0, 2));
  const m = Number(digits.slice(2, 4));
  if (h > 23 || m > 59) return null;
  return h * 60 + m;
}

/** `DDMMYYYY` digits → `DD / MM / YYYY` for display. */
export function formatDate(digits: string): string {
  const d = digits.slice(0, 2);
  const m = digits.slice(2, 4);
  const y = digits.slice(4, 8);
  return [d, m, y].filter(Boolean).join(' / ');
}

/** `DDMMYYYY` → the `YYYY-MM-DD` the API expects, or undefined if not a real date. */
export function toIso(digits: string): string | undefined {
  if (digits.length !== 8) return undefined;
  const day = Number(digits.slice(0, 2));
  const month = Number(digits.slice(2, 4));
  const year = Number(digits.slice(4, 8));

  const date = new Date(Date.UTC(year, month - 1, day));
  // Rejects 31/02 and friends, which Date would silently roll forward.
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return undefined;
  }

  return `${digits.slice(4, 8)}-${digits.slice(2, 4)}-${digits.slice(0, 2)}`;
}

/** Whole years old on the given `YYYY-MM-DD`, as of now. */
export function ageOn(iso: string): number {
  const dob = new Date(`${iso}T00:00:00.000Z`);
  const now = new Date();
  let age = now.getUTCFullYear() - dob.getUTCFullYear();
  const monthDiff = now.getUTCMonth() - dob.getUTCMonth();
  if (monthDiff < 0 || (monthDiff === 0 && now.getUTCDate() < dob.getUTCDate())) age -= 1;
  return age;
}
