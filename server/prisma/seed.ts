import 'dotenv/config';

import { PrismaPg } from '@prisma/adapter-pg';

import { PrismaClient } from '../src/generated/prisma/client';

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

const INTERESTS = [
  { slug: 'travel', label: 'Travel', emoji: '✈️' },
  { slug: 'music', label: 'Music', emoji: '🎵' },
  { slug: 'movies', label: 'Movies', emoji: '🎬' },
  { slug: 'fitness', label: 'Fitness', emoji: '💪' },
  { slug: 'foodie', label: 'Foodie', emoji: '🍜' },
  { slug: 'coffee', label: 'Coffee', emoji: '☕' },
  { slug: 'reading', label: 'Reading', emoji: '📚' },
  { slug: 'gaming', label: 'Gaming', emoji: '🎮' },
  { slug: 'photography', label: 'Photography', emoji: '📷' },
  { slug: 'cooking', label: 'Cooking', emoji: '🍳' },
  { slug: 'cricket', label: 'Cricket', emoji: '🏏' },
  { slug: 'football', label: 'Football', emoji: '⚽' },
  { slug: 'art', label: 'Art', emoji: '🎨' },
  { slug: 'dancing', label: 'Dancing', emoji: '💃' },
  { slug: 'hiking', label: 'Hiking', emoji: '🥾' },
  { slug: 'pets', label: 'Pets', emoji: '🐶' },
  { slug: 'startups', label: 'Startups', emoji: '🚀' },
  { slug: 'yoga', label: 'Yoga', emoji: '🧘' },
  { slug: 'standup', label: 'Stand-up', emoji: '🎤' },
  { slug: 'road-trips', label: 'Road trips', emoji: '🚗' },
];

/** Prompt catalogue — the design's "What Matters to you" card and friends. */
const PROMPTS = [
  { slug: 'what-matters', question: 'What Matters to you', position: 0 },
  { slug: 'perfect-sunday', question: 'A perfect Sunday looks like', position: 1 },
  { slug: 'unreasonably-good', question: "I'm unreasonably good at", position: 2 },
  { slug: 'together-we-should', question: 'Together we should', position: 3 },
  { slug: 'my-simple-pleasure', question: 'My simple pleasure', position: 4 },
  { slug: 'dont-hate-me', question: "Don't hate me if I", position: 5 },
  { slug: 'looking-for', question: "I'm looking for", position: 6 },
  { slug: 'best-travel-story', question: 'My best travel story', position: 7 },
];

/**
 * Starter audit. Each question owns a trait; option weights run -2..2 and the
 * per-trait average is what compatibility compares, so the traits here are the
 * facets that show up on the Match Insight screen.
 */
const AUDIT = [
  {
    slug: 'plans-or-spontaneity',
    prompt: 'Your ideal weekend is…',
    trait: 'spontaneity',
    options: [
      { label: 'Planned down to the hour', weight: -2 },
      { label: 'A loose idea, then improvise', weight: 0 },
      { label: 'Decide when we wake up', weight: 2 },
    ],
  },
  {
    slug: 'social-battery',
    prompt: 'After a long week you want to…',
    trait: 'social_energy',
    options: [
      { label: 'Be alone and recharge', weight: -2 },
      { label: 'See one or two close people', weight: 0 },
      { label: 'Be out with a crowd', weight: 2 },
    ],
  },
  {
    slug: 'conflict-style',
    prompt: 'When something bothers you, you…',
    trait: 'directness',
    options: [
      { label: 'Sit with it before speaking', weight: -2 },
      { label: 'Raise it once it settles', weight: 0 },
      { label: 'Say it straight away', weight: 2 },
    ],
  },
  {
    slug: 'pace-of-commitment',
    prompt: 'A relationship should build…',
    trait: 'pace',
    options: [
      { label: 'Slowly, over months', weight: -2 },
      { label: 'At whatever pace feels right', weight: 0 },
      { label: 'Quickly, when you know you know', weight: 2 },
    ],
  },
  {
    slug: 'emotional-openness',
    prompt: 'Talking about feelings is…',
    trait: 'openness',
    options: [
      { label: 'Something I find hard', weight: -2 },
      { label: 'Fine with the right person', weight: 0 },
      { label: 'How I process everything', weight: 2 },
    ],
  },
  {
    slug: 'routine-or-novelty',
    prompt: 'You would rather…',
    trait: 'novelty',
    options: [
      { label: 'Return to a place you love', weight: -2 },
      { label: 'Mix the familiar and the new', weight: 0 },
      { label: 'Go somewhere you have never been', weight: 2 },
    ],
  },
];

// Spread around central Bengaluru so the distance filter has something to do.
// Lifestyle and birth details are filled in so COSMIC mode and the fact chips
// have real data to render.
const DEMO_USERS = [
  { name: 'Aarav', gender: 'MALE', year: 1996, lat: 12.9716, lng: 77.5946, pronouns: 'He/him', education: 'UNDERGRADUATE', drinking: 'SOMETIMES', smoking: 'NEVER', workout: 'OFTEN', kids: 'WANT', diet: 'OMNIVORE', intent: 'LONG_TERM', job: 'Website Designer', height: 187, birthMin: 545 },
  { name: 'Diya', gender: 'FEMALE', year: 1998, lat: 12.9784, lng: 77.6408, pronouns: 'She/her', education: 'POSTGRADUATE', drinking: 'RARELY', smoking: 'NEVER', workout: 'SOMETIMES', kids: 'UNSURE', diet: 'VEGETARIAN', intent: 'LONG_TERM', job: 'Product Manager', height: 164, birthMin: 780 },
  { name: 'Kabir', gender: 'MALE', year: 1994, lat: 12.9345, lng: 77.6101, pronouns: 'He/him', education: 'UNDERGRADUATE', drinking: 'OFTEN', smoking: 'SOMETIMES', workout: 'RARELY', kids: 'DONT_WANT', diet: 'OMNIVORE', intent: 'CASUAL', job: 'Sound Engineer', height: 175, birthMin: 200 },
  { name: 'Meera', gender: 'FEMALE', year: 1999, lat: 13.0206, lng: 77.6479, pronouns: 'She/her', education: 'UNDERGRADUATE', drinking: 'NEVER', smoking: 'NEVER', workout: 'OFTEN', kids: 'WANT', diet: 'JAIN', intent: 'LONG_TERM', job: 'Physiotherapist', height: 158, birthMin: 1020 },
  { name: 'Rhea', gender: 'FEMALE', year: 1997, lat: 12.9121, lng: 77.6446, pronouns: 'She/her', education: 'DOCTORATE', drinking: 'SOMETIMES', smoking: 'NEVER', workout: 'SOMETIMES', kids: 'UNSURE', diet: 'VEGAN', intent: 'EXPLORING', job: 'Research Scientist', height: 170, birthMin: 615 },
  { name: 'Vivaan', gender: 'MALE', year: 1995, lat: 12.9995, lng: 77.5533, pronouns: 'He/him', education: 'HIGH_SCHOOL', drinking: 'SOMETIMES', smoking: 'RARELY', workout: 'OFTEN', kids: 'HAVE_AND_DONT_WANT', diet: 'HALAL', intent: 'CASUAL', job: 'Chef', height: 181, birthMin: 330 },
  { name: 'Ananya', gender: 'FEMALE', year: 2000, lat: 12.9592, lng: 77.7, pronouns: 'She/her', education: 'UNDERGRADUATE', drinking: 'RARELY', smoking: 'NEVER', workout: 'SOMETIMES', kids: 'WANT', diet: 'EGGETARIAN', intent: 'EXPLORING', job: 'Illustrator', height: 161, birthMin: 900 },
  { name: 'Ishaan', gender: 'NON_BINARY', year: 1997, lat: 12.9852, lng: 77.5855, pronouns: 'They/them', education: 'POSTGRADUATE', drinking: 'NEVER', smoking: 'NEVER', workout: 'RARELY', kids: 'UNSURE', diet: 'VEGETARIAN', intent: 'LONG_TERM', job: 'Copywriter', height: 172, birthMin: 465 },
] as const;

/** Zodiac sign from a birth date. Boundaries are the conventional Western ones. */
const ZODIAC: { sign: string; until: [number, number] }[] = [
  { sign: 'Capricorn', until: [1, 19] },
  { sign: 'Aquarius', until: [2, 18] },
  { sign: 'Pisces', until: [3, 20] },
  { sign: 'Aries', until: [4, 19] },
  { sign: 'Taurus', until: [5, 20] },
  { sign: 'Gemini', until: [6, 20] },
  { sign: 'Cancer', until: [7, 22] },
  { sign: 'Leo', until: [8, 22] },
  { sign: 'Virgo', until: [9, 22] },
  { sign: 'Libra', until: [10, 22] },
  { sign: 'Scorpio', until: [11, 21] },
  { sign: 'Sagittarius', until: [12, 21] },
];

function sunSignOf(date: Date): string {
  const month = date.getUTCMonth() + 1;
  const day = date.getUTCDate();
  for (const { sign, until } of ZODIAC) {
    if (month < until[0] || (month === until[0] && day <= until[1])) return sign;
  }
  return 'Capricorn';
}

async function main() {
  console.log('Seeding interests…');
  for (const interest of INTERESTS) {
    await prisma.interest.upsert({
      where: { slug: interest.slug },
      create: interest,
      update: { label: interest.label, emoji: interest.emoji },
    });
  }

  console.log('Seeding prompts…');
  for (const prompt of PROMPTS) {
    await prisma.prompt.upsert({
      where: { slug: prompt.slug },
      create: prompt,
      update: { question: prompt.question, position: prompt.position, isActive: true },
    });
  }

  console.log('Seeding starter audit…');
  for (const [qIndex, q] of AUDIT.entries()) {
    const question = await prisma.auditQuestion.upsert({
      where: { slug: q.slug },
      create: { slug: q.slug, prompt: q.prompt, trait: q.trait, position: qIndex },
      update: { prompt: q.prompt, trait: q.trait, position: qIndex, isActive: true },
      select: { id: true },
    });

    for (const [oIndex, o] of q.options.entries()) {
      // Options have no natural key, so position within the question is used.
      const existing = await prisma.auditOption.findUnique({
        where: { questionId_position: { questionId: question.id, position: oIndex } },
        select: { id: true },
      });

      if (existing) {
        await prisma.auditOption.update({
          where: { id: existing.id },
          data: { label: o.label, weight: o.weight },
        });
      } else {
        await prisma.auditOption.create({
          data: { questionId: question.id, label: o.label, weight: o.weight, position: oIndex },
        });
      }
    }
  }

  if (process.env.NODE_ENV === 'production') {
    console.log('Production detected — skipping demo profiles.');
    return;
  }

  const allInterests = await prisma.interest.findMany({ select: { id: true } });

  console.log('Seeding demo profiles…');
  for (const [index, demo] of DEMO_USERS.entries()) {
    // Reserved test range, so these never collide with a real signup.
    const phone = `+9155500${String(index + 1).padStart(5, '0')}`;

    const user = await prisma.user.upsert({
      where: { phone },
      create: { phone, phoneVerifiedAt: new Date() },
      update: {},
      select: { id: true },
    });

    const dateOfBirth = new Date(Date.UTC(demo.year, index % 12, ((index * 3) % 27) + 1));

    // Idempotent on purpose: re-running after a schema change backfills the new
    // columns on profiles seeded by an earlier version, so no database reset is
    // ever needed to refresh demo data.
    const scalars = {
      displayName: demo.name,
      dateOfBirth,
      gender: demo.gender,
      bio: `${demo.name} here. Placeholder profile from the seed script.`,
      city: 'Bengaluru',
      latitude: demo.lat,
      longitude: demo.lng,
      jobTitle: demo.job,
      heightCm: demo.height,
      pronouns: demo.pronouns,
      educationLevel: demo.education,
      drinking: demo.drinking,
      smoking: demo.smoking,
      workout: demo.workout,
      kids: demo.kids,
      diet: demo.diet,
      relationshipIntent: demo.intent,
      birthTimeMinutes: demo.birthMin,
      birthPlace: 'Bengaluru, India',
      // Every demo profile is born in Bengaluru, so the zone is known — without
      // it the chart falls back to mean solar time and the ascendant drifts.
      birthTzOffsetMinutes: 330,
      birthLatitude: 12.9716,
      birthLongitude: 77.5946,
      sunSign: sunSignOf(dateOfBirth),
      isComplete: true,
    } as const;

    const profile = await prisma.profile.upsert({
      where: { userId: user.id },
      create: {
        userId: user.id,
        ...scalars,
        preference: { create: { interestedIn: ['MALE', 'FEMALE', 'NON_BINARY', 'OTHER'] } },
      },
      update: scalars,
      select: { id: true },
    });

    // Photos are keyed by (profileId, position), so this tops up a profile that
    // was seeded with fewer of them without disturbing the existing rows.
    for (const position of [0, 1, 2, 3]) {
      await prisma.photo.upsert({
        where: { profileId_position: { profileId: profile.id, position } },
        create: {
          profileId: profile.id,
          // Deterministic placeholder images — swap for real uploads later.
          url: `https://picsum.photos/seed/${demo.name.toLowerCase()}-${position}/800/1200`,
          width: 800,
          height: 1200,
          position,
        },
        update: {},
      });
    }

    await prisma.preference.upsert({
      where: { profileId: profile.id },
      create: { profileId: profile.id, interestedIn: ['MALE', 'FEMALE', 'NON_BINARY', 'OTHER'] },
      update: {},
    });

    // Two prompt answers each, rotating through the catalogue.
    const promptRows = await prisma.prompt.findMany({
      orderBy: { position: 'asc' },
      select: { id: true },
    });
    const chosen = [
      promptRows[index % promptRows.length],
      promptRows[(index + 3) % promptRows.length],
    ].filter((p): p is (typeof promptRows)[number] => p !== undefined);

    for (const [slot, prompt] of chosen.entries()) {
      await prisma.profilePrompt.upsert({
        where: { profileId_promptId: { profileId: profile.id, promptId: prompt.id } },
        create: {
          profileId: profile.id,
          promptId: prompt.id,
          answer: `${demo.name}'s placeholder answer #${slot + 1} from the seed script.`,
          position: slot,
        },
        update: {},
      });
    }

    // Answer the audit so compatibility has real trait scores to compare.
    const questions = await prisma.auditQuestion.findMany({
      orderBy: { position: 'asc' },
      include: { options: { orderBy: { position: 'asc' }, select: { id: true } } },
    });
    for (const [qi, question] of questions.entries()) {
      const option = question.options[(index + qi) % question.options.length];
      if (!option) continue;
      await prisma.auditResponse.upsert({
        where: { userId_questionId: { userId: user.id, questionId: question.id } },
        create: { userId: user.id, questionId: question.id, optionId: option.id },
        update: { optionId: option.id },
      });
    }

    await prisma.subscription.upsert({
      where: { userId: user.id },
      create: { userId: user.id },
      update: {},
    });

    const picks = allInterests.slice(index % 5, (index % 5) + 3);
    await prisma.profileInterest.createMany({
      data: picks.map((i) => ({ profileId: profile.id, interestId: i.id })),
      skipDuplicates: true,
    });
  }

  console.log(
    `Done. ${INTERESTS.length} interests, ${PROMPTS.length} prompts, ${AUDIT.length} audit questions, ${DEMO_USERS.length} demo profiles.`,
  );
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
