import {
  Baby,
  Briefcase,
  Dumbbell,
  GraduationCap,
  MapPin,
  PawPrint,
  Ruler,
  Salad,
  Sparkles,
  Target,
  Users,
  Wine,
} from 'lucide-react-native';
import { ScrollView, Text, View } from 'react-native';

import {
  dietLabel,
  drinkingLabel,
  educationLabel,
  kidsLabel,
  petsLabel,
  relationshipIntentLabel,
  smokingLabel,
  workoutLabel,
} from '@/features/profile/labels';
import { colors, sampled } from '@/theme/tokens';
import type {
  Diet,
  EducationLevel,
  Frequency,
  KidsPreference,
  Pets,
  RelationshipIntent,
} from '@/types/api';

export interface ProfileFacts {
  jobTitle?: string | null;
  city?: string | null;
  heightCm?: number | null;
  school?: string | null;
  educationLevel?: EducationLevel | null;
  drinking?: Frequency | null;
  smoking?: Frequency | null;
  workout?: Frequency | null;
  kids?: KidsPreference | null;
  diet?: Diet | null;
  pets?: Pets | null;
  relationshipIntent?: RelationshipIntent | null;
  pronouns?: string | null;
  sunSign?: string | null;
  /** Cosmic mode inverts the canvas these sit on. */
  tone?: 'light' | 'cosmic';
}

/**
 * Horizontal fact chips under the hero card (Figma 1052:4798 onwards). Anything
 * the person has not answered is dropped rather than shown blank, so a sparse
 * profile renders a short row instead of a row of placeholders.
 */
export function ProfileChips(facts: ProfileFacts) {
  const cosmic = facts.tone === 'cosmic';
  const chips = [
    // Intent leads the row: it is the one fact that decides whether the rest
    // are worth reading at all.
    relationshipIntentLabel(facts.relationshipIntent ?? null) && {
      key: 'intent',
      Icon: Target,
      label: relationshipIntentLabel(facts.relationshipIntent ?? null)!,
    },
    facts.jobTitle && { key: 'job', Icon: Briefcase, label: facts.jobTitle },
    facts.city && { key: 'city', Icon: MapPin, label: facts.city },
    facts.heightCm && { key: 'height', Icon: Ruler, label: `${facts.heightCm}cm` },
    (facts.school || educationLabel(facts.educationLevel ?? null)) && {
      key: 'education',
      Icon: GraduationCap,
      label: facts.school ?? educationLabel(facts.educationLevel ?? null)!,
    },
    drinkingLabel(facts.drinking ?? null) && {
      key: 'drinking',
      Icon: Wine,
      label: drinkingLabel(facts.drinking ?? null)!,
    },
    smokingLabel(facts.smoking ?? null) && {
      key: 'smoking',
      Icon: Sparkles,
      label: `Smoking: ${smokingLabel(facts.smoking ?? null)!.toLowerCase()}`,
    },
    workoutLabel(facts.workout ?? null) && {
      key: 'workout',
      Icon: Dumbbell,
      label: workoutLabel(facts.workout ?? null)!,
    },
    kidsLabel(facts.kids ?? null) && {
      key: 'kids',
      Icon: Baby,
      label: kidsLabel(facts.kids ?? null)!,
    },
    dietLabel(facts.diet ?? null) && {
      key: 'diet',
      Icon: Salad,
      label: dietLabel(facts.diet ?? null)!,
    },
    petsLabel(facts.pets ?? null) && {
      key: 'pets',
      Icon: PawPrint,
      label: petsLabel(facts.pets ?? null)!,
    },
    facts.pronouns && { key: 'pronouns', Icon: Users, label: facts.pronouns },
  ].filter((c): c is { key: string; Icon: typeof Briefcase; label: string } => Boolean(c));

  if (chips.length === 0) return null;

  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-1">
      {chips.map(({ key, Icon, label }) => (
        <View
          key={key}
          className={`flex-row items-center justify-center gap-1.5 rounded-full px-2.5 py-2 ${
            cosmic ? 'bg-cosmic-raised' : 'bg-ink-300/10'
          }`}
        >
          <Icon size={14} color={cosmic ? colors.cosmic.textMuted : sampled.textPrimary} />
          <Text
            className={`font-sans text-2xs ${cosmic ? 'text-cosmic-textPrimary' : 'text-ink-900'}`}
          >
            {label}
          </Text>
        </View>
      ))}
    </ScrollView>
  );
}
