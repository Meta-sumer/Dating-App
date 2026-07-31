import { Stack } from 'expo-router';

import { OnboardingDraftProvider } from '@/features/onboarding/draft';
import { sampled } from '@/theme/tokens';

export default function OnboardingLayout() {
  return (
    // The draft lives above the Stack so answers survive navigation between steps.
    <OnboardingDraftProvider>
      <Stack
        screenOptions={{
          headerShown: true,
          headerTitle: '',
          headerBackButtonDisplayMode: 'minimal',
          headerShadowVisible: false,
          headerTintColor: sampled.textPrimary,
          headerStyle: { backgroundColor: sampled.canvas },
        }}
      />
    </OnboardingDraftProvider>
  );
}
