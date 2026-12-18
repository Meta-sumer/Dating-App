import { useRouter } from 'expo-router';
import { Lock, Mail } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { Txt } from '@/components/ui/text';
import { Wordmark } from '@/components/ui/wordmark';
import { useAuth } from '@/features/auth/auth-context';
import { toApiError } from '@/lib/api';
import { sampled } from '@/theme/tokens';

/** Matches the server's rule. No composition rules — those push people to `Password1!`. */
const MIN_PASSWORD = 8;

export default function RegisterScreen() {
  const router = useRouter();
  const { registerWithEmail } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string>();
  const [submitting, setSubmitting] = useState(false);

  const canSubmit = /\S+@\S+\.\S+/.test(email.trim()) && password.length >= MIN_PASSWORD;

  async function onSubmit() {
    setError(undefined);
    setSubmitting(true);
    try {
      const res = await registerWithEmail(email.trim(), password);
      // A fresh account has no profile, so it always starts at onboarding.
      router.replace(res.needsOnboarding ? '/(onboarding)/intent' : '/(tabs)/discover');
    } catch (err) {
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
              Create your account
            </Txt>
            <Txt variant="body" className="text-center">
              Enter your email address to continue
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
            placeholder="Create password"
            secureTextEntry
            autoCapitalize="none"
            autoComplete="new-password"
          />

          {password.length > 0 && password.length < MIN_PASSWORD ? (
            <Txt variant="caption">At least {MIN_PASSWORD} characters.</Txt>
          ) : null}

          {error ? (
            <Txt variant="caption" className="text-danger">
              {error}
            </Txt>
          ) : null}
        </View>
      </View>

      <View className="gap-4 pb-2">
        <Button
          title="Create account"
          disabled={!canSubmit}
          loading={submitting}
          onPress={() => void onSubmit()}
        />
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/(auth)/login')}
          className="items-center"
        >
          <Text className="font-sans text-sm text-ink-500">
            Already have an account? <Text className="font-body-semibold text-ink-900">Log In</Text>
          </Text>
        </Pressable>
      </View>
    </Screen>
  );
}

/** Bordered input with a leading glyph, as every field in this flow is drawn. */
export function Field({
  Icon,
  ...props
}: React.ComponentProps<typeof TextInput> & { Icon: typeof Mail }) {
  const [focused, setFocused] = useState(false);

  return (
    <View
      className={`h-12 flex-row items-center gap-3 rounded-md border px-4 ${
        focused ? 'border-primary-600' : 'border-ink-300'
      }`}
    >
      <Icon size={16} color={sampled.textMuted} />
      <TextInput
        placeholderTextColor={sampled.textMuted}
        className="flex-1 font-sans text-sm text-ink-900"
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        {...props}
      />
    </View>
  );
}
