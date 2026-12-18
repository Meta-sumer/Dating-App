import { useRouter } from 'expo-router';
import { Lock, Mail } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { Txt } from '@/components/ui/text';
import { Wordmark } from '@/components/ui/wordmark';
import { useAuth } from '@/features/auth/auth-context';
import { toApiError } from '@/lib/api';

import { Field } from './register';

export default function LoginScreen() {
  const router = useRouter();
  const { loginWithEmail } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string>();
  const [submitting, setSubmitting] = useState(false);

  const canSubmit = email.trim().length > 0 && password.length > 0;

  async function onSubmit() {
    setError(undefined);
    setSubmitting(true);
    try {
      const res = await loginWithEmail(email.trim(), password);
      router.replace(res.needsOnboarding ? '/(onboarding)/intent' : '/(tabs)/discover');
    } catch (err) {
      // The server answers the same for an unknown address and a wrong
      // password, and so does this — anything more precise would say which
      // addresses have accounts.
      setError(toApiError(err).message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Screen edges={['top', 'bottom']} contentClassName="px-5">
      <View className="flex-1 gap-8 pt-6">
        <View className="items-center gap-3">
          <Wordmark size="lg" />
          <View className="items-center gap-1">
            <Txt variant="title" className="text-center">
              Welcome Back
            </Txt>
            <Txt variant="body" className="text-center">
              Continue your connections
            </Txt>
          </View>
        </View>

        <View className="gap-3">
          <Field
            Icon={Mail}
            value={email}
            onChangeText={setEmail}
            placeholder="Email"
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
          />
          <Field
            Icon={Lock}
            value={password}
            onChangeText={setPassword}
            placeholder="Password"
            secureTextEntry
            autoCapitalize="none"
            autoComplete="current-password"
          />

          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/(auth)/forgot-password')}
            className="self-end"
          >
            <Txt variant="caption">Forgot Password?</Txt>
          </Pressable>

          {error ? (
            <Txt variant="caption" className="text-danger">
              {error}
            </Txt>
          ) : null}
        </View>
      </View>

      <View className="gap-4 pb-2">
        <Button
          title="Login"
          disabled={!canSubmit}
          loading={submitting}
          onPress={() => void onSubmit()}
        />
        {/* Back to the full set of ways in, not straight to the email form —
            someone who came here by mistake may want Google, Apple or a phone
            number, and the register screen offers none of those. */}
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/(auth)/get-started')}
          className="items-center"
        >
          <Text className="font-sans text-sm text-ink-500">
            Don&apos;t have an account?{' '}
            <Text className="font-body-semibold text-ink-900">Sign Up</Text>
          </Text>
        </Pressable>
      </View>
    </Screen>
  );
}
