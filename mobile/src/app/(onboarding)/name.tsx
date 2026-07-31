import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { TextInput } from 'react-native';

import { OnboardingStep } from '@/components/onboarding/step';
import { useOnboardingDraft } from '@/features/onboarding/draft';
import { useMyProfile } from '@/features/profile/hooks';
import { sampled } from '@/theme/tokens';

export default function NameScreen() {
  const router = useRouter();
  const { draft, set } = useOnboardingDraft();
  const { data: profile } = useMyProfile();

  // Prefill when someone re-enters onboarding to edit an existing profile.
  useEffect(() => {
    if (profile?.displayName && !draft.displayName) set('displayName', profile.displayName);
    // Only seeds the empty draft, so it must not re-run when the draft changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile]);

  const name = draft.displayName.trim();

  return (
    <OnboardingStep
      step={1}
      title="What's your first name?"
      subtitle="This is how you'll appear to others"
      canContinue={name.length >= 2}
      onContinue={() => router.push('/(onboarding)/gender')}
    >
      <TextInput
        value={draft.displayName}
        onChangeText={(v) => set('displayName', v)}
        placeholder="Your first name"
        placeholderTextColor={sampled.border}
        autoCapitalize="words"
        autoFocus
        maxLength={50}
        className="w-full rounded-md border border-ink-300 px-5 py-3 text-center font-sans text-sm text-ink-900"
      />
    </OnboardingStep>
  );
}
