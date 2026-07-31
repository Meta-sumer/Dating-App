import { useRouter } from 'expo-router';
import { View } from 'react-native';

import { OnboardingStep } from '@/components/onboarding/step';
import { OptionRow } from '@/components/ui/option-row';
import { useOnboardingDraft } from '@/features/onboarding/draft';
import type { Gender } from '@/types/api';

/**
 * Labels come from the design (Figma 1052:3563 onwards). "Prefer not to say" maps
 * to the API's `OTHER` — the server has no dedicated undisclosed value.
 */
const GENDERS: { value: Gender; label: string }[] = [
  { value: 'FEMALE', label: 'Female' },
  { value: 'MALE', label: 'Male' },
  { value: 'NON_BINARY', label: 'Non-binary' },
  { value: 'OTHER', label: 'Prefer not to say' },
];

export default function GenderScreen() {
  const router = useRouter();
  const { draft, set } = useOnboardingDraft();

  return (
    <OnboardingStep
      step={2}
      title="Which gender describes you best?"
      subtitle="Helps us personalize your experience"
      canContinue={draft.gender !== undefined}
      onContinue={() => router.push('/(onboarding)/preference')}
    >
      <View className="gap-4">
        {GENDERS.map((g) => (
          <OptionRow
            key={g.value}
            label={g.label}
            selected={draft.gender === g.value}
            onPress={() => set('gender', g.value)}
          />
        ))}
      </View>
    </OnboardingStep>
  );
}
