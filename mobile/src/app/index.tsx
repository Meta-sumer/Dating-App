import { Redirect } from 'expo-router';
import { ActivityIndicator, View } from 'react-native';

import { useAuth } from '@/features/auth/auth-context';
import { sampled } from '@/theme/tokens';

/**
 * Single routing gate. Every cold start lands here and is redirected once the
 * stored session has been checked, so no screen ever has to guess whether the
 * user is authenticated.
 */
export default function Index() {
  const { status, needsOnboarding } = useAuth();

  if (status === 'loading') {
    return (
      <View className="flex-1 items-center justify-center bg-ink-50">
        <ActivityIndicator size="large" color={sampled.action} />
      </View>
    );
  }

  if (status === 'signedOut') return <Redirect href="/(auth)/phone" />;
  if (needsOnboarding) return <Redirect href="/(onboarding)/intent" />;

  return <Redirect href="/(tabs)/discover" />;
}
