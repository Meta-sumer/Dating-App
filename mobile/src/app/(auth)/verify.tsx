import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { OtpInput } from '@/components/ui/otp-input';
import { Screen } from '@/components/ui/screen';
import { Txt } from '@/components/ui/text';
import { Wordmark } from '@/components/ui/wordmark';
import { useAuth } from '@/features/auth/auth-context';
import { toApiError } from '@/lib/api';

/** The server issues six digits (`randomOtp()` server-side). */
const CODE_LENGTH = 6;

/** Seconds before "Resend Code" becomes available again. */
const RESEND_COOLDOWN_S = 45;

/** `+919876543210` → `+91 98****3210`, matching the design's masked hint. */
function maskPhone(phone: string): string {
  const m = phone.match(/^(\+\d{1,3})(\d+)$/);
  if (!m) return phone;
  const [, dial, rest] = m;
  if (rest.length <= 6) return `${dial} ${rest}`;
  return `${dial} ${rest.slice(0, 2)}${'*'.repeat(rest.length - 6)}${rest.slice(-4)}`;
}

export default function VerifyScreen() {
  const router = useRouter();
  const { phone, devCode } = useLocalSearchParams<{ phone: string; devCode?: string }>();
  const { verifyOtp, requestOtp } = useAuth();

  // In development the server echoes the OTP back so testing needs no SMS gateway.
  const [code, setCode] = useState(devCode ?? '');
  const [error, setError] = useState<string>();
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);

  // Starts counting straight away: a code was already sent to get here, so
  // offering "Resend" immediately would just burn the one that just arrived.
  const [cooldown, setCooldown] = useState(RESEND_COOLDOWN_S);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  async function onSubmit() {
    setError(undefined);
    setSubmitting(true);

    try {
      const result = await verifyOtp(phone, code.trim());
      router.replace(result.needsOnboarding ? '/(onboarding)/intent' : '/(tabs)/discover');
    } catch (err) {
      setError(toApiError(err).message);
    } finally {
      setSubmitting(false);
    }
  }

  async function onResend() {
    setError(undefined);
    setResending(true);
    try {
      const { devCode: fresh } = await requestOtp(phone);
      setCode(fresh ?? '');
      setCooldown(RESEND_COOLDOWN_S);
    } catch (err) {
      setError(toApiError(err).message);
    } finally {
      setResending(false);
    }
  }

  return (
    <Screen scroll contentClassName="items-center">
      <View className="h-28 justify-end">
        <Wordmark />
      </View>

      <View className="mt-14 w-full items-center gap-8">
        <View className="items-center gap-3">
          <Txt variant="title" className="text-center">
            Verify your number
          </Txt>

          <View className="flex-row items-start gap-2">
            <Txt variant="body">Code sent to {maskPhone(phone)}</Txt>
            <Pressable onPress={() => router.back()} accessibilityRole="button">
              <Txt variant="label" className="underline">
                Change
              </Txt>
            </Pressable>
          </View>
        </View>

        <View className="items-center gap-5">
          <OtpInput
            value={code}
            onChangeText={(next) => {
              setCode(next);
              // Clearing on edit keeps the boxes from staying red while retyping.
              if (error) setError(undefined);
            }}
            length={CODE_LENGTH}
            invalid={Boolean(error)}
          />

          <View className="items-center gap-1">
            {error ? (
              <Txt variant="caption" className="text-center text-danger">
                {error}
              </Txt>
            ) : null}

            {cooldown > 0 ? (
              <Txt variant="caption">
                Resend code in <Txt variant="caption" className="text-ink-900">{cooldown}s</Txt>
              </Txt>
            ) : (
              <Pressable onPress={onResend} disabled={resending} accessibilityRole="button">
                <Txt variant="caption" className="underline">
                  {resending ? 'Sending…' : 'Resend Code'}
                </Txt>
              </Pressable>
            )}
          </View>
        </View>

        <Button
          title="Verify"
          onPress={onSubmit}
          disabled={code.length !== CODE_LENGTH}
          loading={submitting}
        />
      </View>
    </Screen>
  );
}
