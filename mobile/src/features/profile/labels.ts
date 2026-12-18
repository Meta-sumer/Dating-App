import type {
  Diet,
  EducationLevel,
  Frequency,
  HasChildren,
  Pets,
  Intent,
  KidsPreference,
  RelationshipIntent,
  Religion,
  Sexuality,
} from '@/types/api';

/**
 * Human labels for the API's enums.
 *
 * `Frequency` is one shared scale across drinking, smoking and working out, so the
 * labels are per-field: "Socially" reads right for a drink and wrong for a gym
 * session, which is exactly why the enum itself stays neutral.
 */

export const DRINKING: { value: Frequency; label: string }[] = [
  { value: 'NEVER', label: 'Never' },
  { value: 'RARELY', label: 'Rarely' },
  { value: 'SOMETIMES', label: 'Socially' },
  { value: 'OFTEN', label: 'Often' },
];

export const SMOKING: { value: Frequency; label: string }[] = [
  { value: 'NEVER', label: 'Never' },
  { value: 'RARELY', label: 'Rarely' },
  { value: 'SOMETIMES', label: 'Socially' },
  { value: 'OFTEN', label: 'Regularly' },
];

export const WORKOUT: { value: Frequency; label: string }[] = [
  { value: 'NEVER', label: 'Never' },
  { value: 'RARELY', label: 'Almost never' },
  { value: 'SOMETIMES', label: 'Sometimes' },
  { value: 'OFTEN', label: 'Often' },
];

export const KIDS: { value: KidsPreference; label: string }[] = [
  { value: 'WANT', label: 'Want kids' },
  { value: 'DONT_WANT', label: "Don't want kids" },
  { value: 'HAVE_AND_WANT_MORE', label: 'Have kids, want more' },
  { value: 'HAVE_AND_DONT_WANT', label: "Have kids, don't want more" },
  { value: 'UNSURE', label: 'Not sure yet' },
];

export const EDUCATION: { value: EducationLevel; label: string }[] = [
  { value: 'HIGH_SCHOOL', label: 'High school' },
  { value: 'UNDERGRADUATE', label: 'Undergraduate degree' },
  { value: 'POSTGRADUATE', label: 'Postgraduate degree' },
  { value: 'DOCTORATE', label: 'Doctorate' },
  { value: 'OTHER', label: 'Other' },
];

export const DIET: { value: Diet; label: string }[] = [
  { value: 'OMNIVORE', label: 'Non-vegetarian' },
  { value: 'VEGETARIAN', label: 'Vegetarian' },
  { value: 'EGGETARIAN', label: 'Eggetarian' },
  { value: 'VEGAN', label: 'Vegan' },
  { value: 'JAIN', label: 'Jain' },
  { value: 'HALAL', label: 'Halal' },
  { value: 'OTHER', label: 'Other' },
];

export const RELATIONSHIP_INTENTS: { value: RelationshipIntent; label: string }[] = [
  { value: 'LONG_TERM', label: 'Long-term' },
  { value: 'CASUAL', label: 'Casual' },
  { value: 'EXPLORING', label: 'Still figuring it out' },
];

export const RELIGIONS: { value: Religion; label: string }[] = [
  { value: 'HINDU', label: 'Hindu' },
  { value: 'MUSLIM', label: 'Muslim' },
  { value: 'CHRISTIAN', label: 'Christian' },
  { value: 'SIKH', label: 'Sikh' },
  { value: 'BUDDHIST', label: 'Buddhist' },
  { value: 'JAIN', label: 'Jain' },
  { value: 'SPIRITUAL_NOT_RELIGIOUS', label: 'Spiritual (not religious)' },
  { value: 'NO_RELIGION', label: 'No religion' },
  { value: 'PREFER_NOT_TO_SAY', label: 'Prefer not to say' },
];

export const SEXUALITIES: { value: Sexuality; label: string }[] = [
  { value: 'STRAIGHT', label: 'Straight' },
  { value: 'GAY', label: 'Gay' },
  { value: 'LESBIAN', label: 'Lesbian' },
  { value: 'BISEXUAL', label: 'Bisexual' },
  { value: 'ASEXUAL', label: 'Asexual' },
  { value: 'PREFER_NOT_TO_SAY', label: 'Prefer not to say' },
];

export const HAS_CHILDREN: { value: HasChildren; label: string }[] = [
  { value: 'NO', label: 'No' },
  { value: 'YES', label: 'Yes' },
  { value: 'PREFER_NOT_TO_SAY', label: 'Prefer not to say' },
];

export const PETS: { value: Pets; label: string }[] = [
  { value: 'DOG', label: 'Dog' },
  { value: 'CAT', label: 'Cat' },
  { value: 'BOTH', label: 'Dog and cat' },
  { value: 'OTHER', label: 'Other pet' },
  { value: 'NONE', label: 'No pets' },
  { value: 'PREFER_NOT_TO_SAY', label: 'Prefer not to say' },
];

export const PRONOUNS = ['She/her', 'He/him', 'They/them'];

export const INTENTS: { value: Intent; label: string; detail: string }[] = [
  { value: 'DATING', label: 'Dating', detail: 'Meet someone new, one to one' },
  { value: 'COUPLE', label: 'As a couple', detail: 'Explore together with a partner' },
];

const lookup = <T extends string>(table: { value: T; label: string }[], value: T | null) =>
  value === null ? null : (table.find((t) => t.value === value)?.label ?? null);

export const drinkingLabel = (v: Frequency | null) => lookup(DRINKING, v);
export const smokingLabel = (v: Frequency | null) => lookup(SMOKING, v);
export const workoutLabel = (v: Frequency | null) => lookup(WORKOUT, v);
export const kidsLabel = (v: KidsPreference | null) => lookup(KIDS, v);
export const educationLabel = (v: EducationLevel | null) => lookup(EDUCATION, v);
export const dietLabel = (v: Diet | null) => lookup(DIET, v);
/** Null for "prefer not to say" — a chip that declines to answer is not a fact. */
export const petsLabel = (v: Pets | null) => (v === 'PREFER_NOT_TO_SAY' ? null : lookup(PETS, v));
export const relationshipIntentLabel = (v: RelationshipIntent | null) =>
  lookup(RELATIONSHIP_INTENTS, v);

/** `545` → `9:05 am`. Minutes past local midnight at the birth place. */
export function birthTimeLabel(minutes: number | null): string | null {
  if (minutes === null) return null;
  const h24 = Math.floor(minutes / 60);
  const m = minutes % 60;
  const suffix = h24 < 12 ? 'am' : 'pm';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${suffix}`;
}
