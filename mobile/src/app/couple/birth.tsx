import { useRouter } from 'expo-router';
import { useState } from 'react';

import { BirthFields } from '@/components/onboarding/birth-fields';
import { OnboardingStep } from '@/components/onboarding/step';
import { toIso, toMinutes } from '@/features/onboarding/birth-input';
import { usePatchProfile, useSaveBirthDetails } from '@/features/profile/hooks';
import { toApiError } from '@/lib/api';

/**
 * Couple onboarding, step 2: your own birth details.
 *
 * Date goes to the profile (it is the same `dateOfBirth` the dating flow sets);
 * time and place go to the birth-details endpoint, which is what the chart reads.
 */
export default function CoupleBirthScreen() {
  const router = useRouter();
  const patch = usePatchProfile();
  const saveBirth = useSaveBirthDetails();

  const [dateDigits, setDateDigits] = useState('');
  const [timeDigits, setTimeDigits] = useState('');
  const [timeUnknown, setTimeUnknown] = useState(false);
  const [place, setPlace] = useState('');
  const [error, setError] = useState<string>();

  const iso = toIso(dateDigits);

  async function onContinue() {
    setError(undefined);
    if (!iso) {
      setError('Please enter a real date of birth.');
      return;
    }

    try {
      await patch.mutateAsync({ dateOfBirth: iso });
      await saveBirth.mutateAsync({
        birthTimeMinutes: timeUnknown ? null : toMinutes(timeDigits),
        birthPlace: place.trim() || null,
      });
      router.push('/couple/partner');
    } catch (err) {
      setError(toApiError(err).message);
    }
  }

  return (
    <OnboardingStep
      step={2}
      totalSteps={3}
      title="Your birth details"
      subtitle="Used to understand your compatibility"
      canContinue={dateDigits.length === 8}
      loading={patch.isPending || saveBirth.isPending}
      error={error}
      onContinue={() => void onContinue()}
    >
      <BirthFields
        dateDigits={dateDigits}
        onDateChange={setDateDigits}
        timeDigits={timeDigits}
        onTimeChange={setTimeDigits}
        timeUnknown={timeUnknown}
        onTimeUnknownChange={setTimeUnknown}
        place={place}
        onPlaceChange={setPlace}
      />
    </OnboardingStep>
  );
}
