import { useRouter } from 'expo-router';
import { Mail } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { Txt } from '@/components/ui/text';
import { Wordmark } from '@/components/ui/wordmark';
import { useAuth } from '@/features/auth/auth-context';
import { toApiError } from '@/lib/api';

import { Field } from './register';

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const { requestPasswordReset } = useAuth();

  const [email, setEmail] = useState('');
  const [error, setError] = useState<string>();
  const [submitting, setSubmitting] = useState(false);

  const canSubmit = /\S+@\S+\.\S+/.test(email.trim());

  async function onSubmit() {
    setError(undefined);
    setSubmitting(true);
    try {
      const { devLink } = await requestPasswordReset(email.trim());
      // Always forward, registered or not — the server answers identically, and
      // a different screen here would leak which addresses have accounts.
      router.push({
        pathname: '/(auth)/check-inbox',
        params: { email: email.trim(), ...(devLink ? { devLink } : {}) },
      });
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
              Reset your password
            </Txt>
            <Txt variant="body" className="text-center">
              Enter your email and we&apos;ll send you a reset link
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
          {error ? (
            <Txt variant="caption" className="text-danger">
              {error}
            </Txt>
          ) : null}
        </View>
      </View>

      <View className="pb-2">
        <Button
          title="Send reset Link"
          disabled={!canSubmit}
          loading={submitting}
          onPress={() => void onSubmit()}
        />
      </View>
    </Screen>
  );
}
