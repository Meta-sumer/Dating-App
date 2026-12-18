import { useRouter } from 'expo-router';
import { useState } from 'react';

import { OnboardingStep } from '@/components/onboarding/step';
import { Field } from '@/components/ui/field';
import { useMyProfile, usePatchProfile } from '@/features/profile/hooks';
import { toApiError } from '@/lib/api';

/**
 * Couple onboarding, step 1: your own name.
 *
 * Writes the same `displayName` the dating flow does — there is one profile per
 * user, and couple mode is a lens on it rather than a second identity.
 */
export default function CoupleNameScreen() {
  const router = useRouter();
  const { data: profile } = useMyProfile();
  const patch = usePatchProfile();

  const [name, setName] = useState(profile?.displayName ?? '');
  const [error, setError] = useState<string>();

  async function onContinue() {
    setError(undefined);
    try {
      await patch.mutateAsync({ displayName: name.trim() });
      router.push('/couple/birth');
    } catch (err) {
      setError(toApiError(err).message);
    }
  }

  return (
    <OnboardingStep
      step={1}
      totalSteps={3}
      title="What should we call you?"
      subtitle="This is how you'll appear to others"
      canContinue={name.trim().length > 0}
      loading={patch.isPending}
      error={error}
      onContinue={() => void onContinue()}
    >
      <Field
        value={name}
        onChangeText={setName}
        placeholder="Your name"
        maxLength={50}
        autoCapitalize="words"
      />
    </OnboardingStep>
  );
}
