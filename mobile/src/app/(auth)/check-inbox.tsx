import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { Txt } from '@/components/ui/text';
import { Wordmark } from '@/components/ui/wordmark';
import { useAuth } from '@/features/auth/auth-context';
import { toApiError } from '@/lib/api';

export default function CheckInboxScreen() {
  const router = useRouter();
  const { email, devLink } = useLocalSearchParams<{ email?: string; devLink?: string }>();
  const { requestPasswordReset } = useAuth();

  const [sending, setSending] = useState(false);
  const [note, setNote] = useState<string>();
  const [link, setLink] = useState(devLink);

  async function resend() {
    if (!email) return;
    setNote(undefined);
    setSending(true);
    try {
      const res = await requestPasswordReset(email);
      setLink(res.devLink);
      setNote('Sent again.');
    } catch (err) {
      setNote(toApiError(err).message);
    } finally {
      setSending(false);
    }
  }

  return (
    <Screen edges={['top', 'bottom']} contentClassName="px-5">
      <View className="flex-1 justify-center gap-4">
        <View className="items-center gap-3">
          <Wordmark size="lg" />
          <View className="items-center gap-1">
            <Txt variant="title" className="text-center">
              Check your inbox
            </Txt>
            <Txt variant="body" className="text-center">
              We sent a password reset link to your email
            </Txt>
          </View>
        </View>

        {/* Development only: with MAIL_PROVIDER=console nothing is actually
            posted, so the link is shown here rather than being unreachable. */}
        {link ? (
          <View className="gap-1 rounded-md border border-ink-300 bg-ink-100 p-4">
            <Txt variant="caption">Dev only — no mail gateway is configured:</Txt>
            <Txt variant="caption" selectable className="text-ink-900">
              {link}
            </Txt>
          </View>
        ) : null}

        {note ? (
          <Txt variant="caption" className="text-center">
            {note}
          </Txt>
        ) : null}
      </View>

      <View className="gap-3 pb-2">
        <Button title="Back to login" onPress={() => router.replace('/(auth)/login')} />
        <Button
          title="Resend Link"
          variant="secondary"
          loading={sending}
          disabled={!email}
          onPress={() => void resend()}
        />
      </View>
    </Screen>
  );
}
