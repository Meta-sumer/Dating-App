import { useLocalSearchParams, useRouter } from 'expo-router';
import { Lock } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { Txt } from '@/components/ui/text';
import { Wordmark } from '@/components/ui/wordmark';
import { useAuth } from '@/features/auth/auth-context';
import { toApiError } from '@/lib/api';

import { Field } from './register';

const MIN_PASSWORD = 8;

/**
 * Where the emailed link lands: `/reset-password?token=…`.
 *
 * The token is single-use and short-lived, and resetting kills every existing
 * session, so this always ends at the login screen rather than signing the user
 * straight in.
 */
export default function ResetPasswordScreen() {
  const router = useRouter();
  const { token } = useLocalSearchParams<{ token?: string }>();
  const { resetPassword } = useAuth();

  const [password, setPassword] = useState('');
  const [error, setError] = useState<string>();
  const [submitting, setSubmitting] = useState(false);

  const canSubmit = Boolean(token) && password.length >= MIN_PASSWORD;

  async function onSubmit() {
    if (!token) return;
    setError(undefined);
    setSubmitting(true);
    try {
      await resetPassword(token, password);
      router.replace('/(auth)/login');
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
              Choose a new password
            </Txt>
            <Txt variant="body" className="text-center">
              You&apos;ll be signed out everywhere else
            </Txt>
          </View>
        </View>

        {token ? (
          <View className="gap-3">
            <Field
              Icon={Lock}
              value={password}
              onChangeText={setPassword}
              placeholder="New password"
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
        ) : (
          <Txt variant="body" className="text-center">
            This link is missing its token. Ask for a new one from the login screen.
          </Txt>
        )}
      </View>

      <View className="pb-2">
        <Button
          title="Set new password"
          disabled={!canSubmit}
          loading={submitting}
          onPress={() => void onSubmit()}
        />
      </View>
    </Screen>
  );
}
