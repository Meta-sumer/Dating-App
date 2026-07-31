import { useRouter } from 'expo-router';
import { View } from 'react-native';

import { OnboardingStep } from '@/components/onboarding/step';
import { OptionRow } from '@/components/ui/option-row';
import { useOnboardingDraft } from '@/features/onboarding/draft';
import type { Gender } from '@/types/api';

const ALL: Gender[] = ['MALE', 'FEMALE', 'NON_BINARY', 'OTHER'];

/**
 * The design offers three choices — Women, Men, Everyone (Figma 1052:3617-3625) —
 * whereas the API stores an array of genders. "Everyone" is therefore the full set
 * rather than a distinct value, which also keeps non-binary users discoverable.
 */
const OPTIONS: { key: string; label: string; value: Gender[] }[] = [
  { key: 'women', label: 'Women', value: ['FEMALE'] },
  { key: 'men', label: 'Men', value: ['MALE'] },
  { key: 'everyone', label: 'Everyone', value: ALL },
];

const sameSet = (a: Gender[], b: Gender[]) =>
  a.length === b.length && a.every((g) => b.includes(g));

export default function PreferenceScreen() {
  const router = useRouter();
  const { draft, set } = useOnboardingDraft();

  return (
    <OnboardingStep
      step={3}
      title="Who do you want to meet?"
      subtitle="Helps us personalize your experience"
      canContinue={draft.interestedIn.length > 0}
      onContinue={() => router.push('/(onboarding)/birth')}
    >
      <View className="gap-4">
        {OPTIONS.map((o) => (
          <OptionRow
            key={o.key}
            label={o.label}
            selected={sameSet(draft.interestedIn, o.value)}
            onPress={() => set('interestedIn', o.value)}
          />
        ))}
      </View>
    </OnboardingStep>
  );
}
