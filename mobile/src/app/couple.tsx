import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Screen } from '@/components/ui/screen';
import { Txt } from '@/components/ui/text';
import {
  useCoupleAccept,
  useCoupleInvite,
  useCoupleLink,
  useEndCouple,
} from '@/features/engagement/hooks';
import { toApiError } from '@/lib/api';

export default function CoupleScreen() {
  const router = useRouter();
  const { data: link, isLoading } = useCoupleLink();
  const invite = useCoupleInvite();
  const accept = useCoupleAccept();
  const end = useEndCouple();

  const [code, setCode] = useState('');
  const [error, setError] = useState<string>();

  async function run(fn: () => Promise<unknown>) {
    setError(undefined);
    try {
      await fn();
    } catch (err) {
      setError(toApiError(err).message);
    }
  }

  const partnerName =
    link?.partner?.profile?.displayName ?? link?.initiator?.profile?.displayName ?? 'your partner';

  return (
    <Screen scroll edges={['top', 'bottom']} contentClassName="gap-6 pt-2">
      <View className="flex-row items-center justify-between">
        <Txt variant="title" className="text-2xl">
          Couple
        </Txt>
        <Pressable onPress={() => router.back()} accessibilityRole="button">
          <Txt variant="label">Close</Txt>
        </Pressable>
      </View>

      {isLoading ? <Txt variant="body">Loading…</Txt> : null}

      {link?.status === 'ACTIVE' ? (
        <View className="gap-3 rounded-[24px] border border-ink-300/30 bg-ink-50 p-4">
          <Txt variant="heading" className="font-body-medium">
            Linked with {partnerName}
          </Txt>
          <Txt variant="body">
            You are exploring Ného together. Ending the link returns you both to solo discovery.
          </Txt>
          <Button
            title="End couple link"
            variant="secondary"
            loading={end.isPending}
            onPress={() =>
              Alert.alert('End the link?', 'You will both go back to solo discovery.', [
                { text: 'Keep it', style: 'cancel' },
                {
                  text: 'End link',
                  style: 'destructive',
                  onPress: () => void run(() => end.mutateAsync()),
                },
              ])
            }
          />
        </View>
      ) : link?.status === 'PENDING' ? (
        <View className="gap-3 rounded-[24px] border border-ink-300/30 bg-ink-50 p-4">
          <Txt variant="heading" className="font-body-medium">
            Waiting for your partner
          </Txt>
          <Txt variant="body">Share this code with them. It works once.</Txt>

          <View className="items-center rounded-md border border-ink-300 py-4">
            <Text className="font-body-semibold text-3xl tracking-[6px] text-ink-900">
              {link.inviteCode}
            </Text>
          </View>

          <Button
            title="Cancel invite"
            variant="secondary"
            loading={end.isPending}
            onPress={() => void run(() => end.mutateAsync())}
          />
        </View>
      ) : (
        <>
          {/* The guided route: your details, then theirs — which works even if
              they never sign up, since the chart only needs birth details. */}
          <View className="gap-3 rounded-[24px] border border-ink-300/30 bg-ink-50 p-4">
            <Txt variant="heading" className="font-body-medium">
              Set up together
            </Txt>
            <Txt variant="body">
              Add your details and your partner&apos;s to see your compatibility straight away.
            </Txt>
            <Button title="Start setup" onPress={() => router.push('/couple/name')} />
          </View>

          <View className="gap-3 rounded-[24px] border border-ink-300/30 bg-ink-50 p-4">
            <Txt variant="heading" className="font-body-medium">
              Invite your partner
            </Txt>
            <Txt variant="body">
              We&apos;ll give you a code to share. Once they enter it, you explore together.
            </Txt>
            <Button
              title="Create invite code"
              loading={invite.isPending}
              onPress={() => void run(() => invite.mutateAsync())}
            />
          </View>

          <View className="gap-3 rounded-[24px] border border-ink-300/30 bg-ink-50 p-4">
            <Txt variant="heading" className="font-body-medium">
              Have a code?
            </Txt>
            <Field
              value={code}
              // Codes are generated from an unambiguous uppercase alphabet; the
              // server accepts any case, this just makes it look right while typing.
              onChangeText={(v) => setCode(v.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
              placeholder="ABC123"
              autoCapitalize="characters"
              maxLength={12}
            />
            <Button
              title="Join my partner"
              disabled={code.length < 4}
              loading={accept.isPending}
              onPress={() => void run(() => accept.mutateAsync(code))}
            />
          </View>
        </>
      )}

      {error ? (
        <Txt variant="caption" className="text-danger">
          {error}
        </Txt>
      ) : null}
    </Screen>
  );
}
