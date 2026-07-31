import { useRouter } from 'expo-router';
import { ChevronDown } from 'lucide-react-native';
import { useState } from 'react';
import { Text, TextInput, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { Txt } from '@/components/ui/text';
import { Wordmark } from '@/components/ui/wordmark';
import { useAuth } from '@/features/auth/auth-context';
import { toApiError } from '@/lib/api';
import { sampled } from '@/theme/tokens';

/** Default country code — change when the app launches outside India. */
const DIAL_CODE = '+91';
const FLAG = '🇮🇳';

export default function PhoneScreen() {
  const router = useRouter();
  const { requestOtp } = useAuth();

  const [national, setNational] = useState('');
  const [error, setError] = useState<string>();
  const [submitting, setSubmitting] = useState(false);
  const [focused, setFocused] = useState(false);

  const digits = national.replace(/\D/g, '');
  const isValid = digits.length === 10;

  async function onSubmit() {
    setError(undefined);
    setSubmitting(true);

    const phone = `${DIAL_CODE}${digits}`;

    try {
      const { devCode } = await requestOtp(phone);
      router.push({
        pathname: '/(auth)/verify',
        params: { phone, ...(devCode ? { devCode } : {}) },
      });
    } catch (err) {
      setError(toApiError(err).message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Screen scroll contentClassName="items-center">
      {/* The design pins the wordmark at 145px and the content block at 226px on an
          812pt frame; expressed as flex so it survives taller and shorter devices. */}
      <View className="h-28 justify-end">
        <Wordmark />
      </View>

      <View className="mt-14 w-full items-center gap-10">
        <View className="items-center gap-3">
          <Txt variant="title" className="text-center">
            Enter your phone number
          </Txt>
          <Txt variant="body" className="text-center">
            We&apos;ll send you a verification code
          </Txt>
        </View>

        {/* Country selector and number share one bordered box (Figma 1052:3320).
            Only one dial code is supported today, so the selector is inert — it is
            rendered because the design's layout depends on it, not as a promise. */}
        <View className="w-full gap-2">
          <View
            className={`w-full flex-row items-center gap-2 rounded-md border px-5 py-3 ${
              error ? 'border-danger' : focused ? 'border-ink-500' : 'border-ink-300'
            }`}
          >
            <Text className="text-[22px]">{FLAG}</Text>
            <ChevronDown size={16} color={sampled.textPrimary} />

            <Text className="font-sans text-sm text-ink-900">{DIAL_CODE}</Text>

            <TextInput
              value={national}
              onChangeText={setNational}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              placeholder="98765 43210"
              placeholderTextColor={sampled.border}
              keyboardType="phone-pad"
              autoComplete="tel"
              textContentType="telephoneNumber"
              maxLength={12}
              className="flex-1 font-sans text-sm text-ink-900"
            />
          </View>

          {error ? (
            <Txt variant="caption" className="text-center text-danger">
              {error}
            </Txt>
          ) : null}
        </View>

        <Button title="Continue" onPress={onSubmit} disabled={!isValid} loading={submitting} />
      </View>

      <View className="flex-1" />

      <Txt variant="caption" className="text-center">
        By continuing you agree to our Terms and Privacy Policy. You must be 18 or older.
      </Txt>
    </Screen>
  );
}
