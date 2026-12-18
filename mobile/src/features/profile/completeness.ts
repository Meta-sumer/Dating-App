import { type Href } from 'expo-router';

import type { MyProfile } from '@/types/api';

export interface Task {
  key: string;
  label: string;
  done: boolean;
  href: Href;
  /** Blocks discovery entirely, rather than just thinning the profile. */
  required?: boolean;
}

/**
 * The tasks behind the "Complete profile • 68%" pill.
 *
 * Kept in the same order as onboarding so the list reads as "where you got to",
 * and `required` marks the two things the server actually checks before it will
 * put you in anyone's deck — everything else only makes the profile better.
 */
export function profileTasks(p: MyProfile): Task[] {
  return [
    {
      key: 'basics',
      label: 'Name, birthday and gender',
      done: p.displayName.length > 0 && p.dateOfBirth.length > 0,
      href: '/(onboarding)/name',
      required: true,
    },
    {
      key: 'photo',
      label: 'At least one photo',
      done: p.photos.length >= 1,
      href: '/(tabs)/profile',
      required: true,
    },
    { key: 'photos', label: 'Three or more photos', done: p.photos.length >= 3, href: '/(tabs)/profile' },
    { key: 'bio', label: 'A short bio', done: Boolean(p.bio), href: '/(onboarding)/lifestyle' },
    {
      key: 'work',
      label: 'What you do',
      done: Boolean(p.jobTitle) || Boolean(p.school),
      href: '/(onboarding)/name',
    },
    {
      key: 'lifestyle',
      label: 'Lifestyle answers',
      done: Boolean(p.drinking) || Boolean(p.smoking) || Boolean(p.workout) || Boolean(p.diet),
      href: '/(onboarding)/lifestyle',
    },
    { key: 'interests', label: 'Your interests', done: p.interests.length > 0, href: '/(onboarding)/prompts' },
    { key: 'prompts', label: 'Answer a prompt', done: p.prompts.length > 0, href: '/(onboarding)/prompts' },
    { key: 'location', label: 'Share your location', done: p.latitude !== null, href: '/(onboarding)/location' },
    {
      key: 'birth',
      label: 'Birth time, for your rising sign',
      done: p.birthTimeMinutes !== null,
      href: '/(onboarding)/birth',
    },
  ];
}

export const completeness = (p: MyProfile) => {
  const tasks = profileTasks(p);
  return Math.round((tasks.filter((t) => t.done).length / tasks.length) * 100);
};
