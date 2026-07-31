import { useRouter } from 'expo-router';
import { Check } from 'lucide-react-native';
import { useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { Txt } from '@/components/ui/text';
import { useCancelSubscription, useSubscribe, useSubscription } from '@/features/engagement/hooks';
import { toApiError } from '@/lib/api';
import { sampled } from '@/theme/tokens';

const PERKS: Record<'PLUS' | 'PREMIUM', string[]> = {
  PLUS: [
    '100 likes a day',
    'See everyone who liked you',
    'Match Insight on every match',
    'Cosmic discovery lens',
  ],
  PREMIUM: [
    'Unlimited likes',
    'See everyone who liked you',
    'Match Insight on every match',
    'Cosmic discovery lens',
    'Height, education and lifestyle filters',
  ],
};

export default function SubscriptionScreen() {
  const router = useRouter();
  const { data, isLoading } = useSubscription();
  const subscribe = useSubscribe();
  const cancel = useCancelSubscription();
  const [error, setError] = useState<string>();

  const tier = data?.subscription.tier ?? 'FREE';

  async function onSubscribe(next: 'PLUS' | 'PREMIUM') {
    setError(undefined);
    try {
      await subscribe.mutateAsync(next);
    } catch (err) {
      setError(toApiError(err).message);
    }
  }

  return (
    <Screen scroll edges={['top', 'bottom']} contentClassName="gap-6 pt-2">
      <View className="flex-row items-center justify-between">
        <Txt variant="title" className="text-2xl">
          Plans
        </Txt>
        <Pressable onPress={() => router.back()} accessibilityRole="button">
          <Txt variant="label">Close</Txt>
        </Pressable>
      </View>

      {/* No payment is taken anywhere in this flow — the server records the
          entitlement directly. A store integration would validate a receipt
          before granting anything. */}
      <View className="rounded-md border border-ink-300 bg-ink-100 p-4">
        <Txt variant="caption">
          Billing is not connected yet. Choosing a plan grants it immediately for testing and
          charges nothing.
        </Txt>
      </View>

      <View className="gap-1">
        <Txt variant="label">Your plan</Txt>
        <Txt variant="title">{tier === 'FREE' ? 'Free' : `Ného ${tier === 'PLUS' ? 'Plus' : 'Premium'}`}</Txt>
        {data?.subscription.expiresAt ? (
          <Txt variant="caption">
            {data.subscription.status === 'CANCELLED' ? 'Ends' : 'Renews'} on{' '}
            {new Date(data.subscription.expiresAt).toLocaleDateString()}
          </Txt>
        ) : null}
      </View>

      {isLoading ? <Txt variant="body">Loading…</Txt> : null}

      {(data?.plans ?? []).map((plan) => {
        const isCurrent = tier === plan.tier;
        return (
          <View
            key={plan.tier}
            className="gap-3 rounded-[24px] border border-ink-300/30 bg-ink-50 p-4"
          >
            <View className="flex-row items-baseline justify-between">
              <Text className="font-body-medium text-xl text-ink-900">{plan.name}</Text>
              <Text className="font-sans text-sm text-ink-500">
                ₹{plan.priceInr}/{plan.period}
              </Text>
            </View>

            <View className="gap-2">
              {PERKS[plan.tier].map((perk) => (
                <View key={perk} className="flex-row items-center gap-2">
                  <Check size={16} color={sampled.textPrimary} />
                  <Txt variant="body" className="flex-1">
                    {perk}
                  </Txt>
                </View>
              ))}
            </View>

            <Button
              title={isCurrent ? 'Current plan' : `Choose ${plan.name}`}
              variant={isCurrent ? 'secondary' : 'primary'}
              disabled={isCurrent}
              loading={subscribe.isPending}
              onPress={() => void onSubscribe(plan.tier)}
            />
          </View>
        );
      })}

      {error ? (
        <Txt variant="caption" className="text-danger">
          {error}
        </Txt>
      ) : null}

      {tier !== 'FREE' && data?.subscription.status === 'ACTIVE' ? (
        <Button
          title="Cancel plan"
          variant="ghost"
          loading={cancel.isPending}
          onPress={() =>
            Alert.alert('Cancel plan?', 'You keep your benefits until the period ends.', [
              { text: 'Keep plan', style: 'cancel' },
              { text: 'Cancel plan', style: 'destructive', onPress: () => cancel.mutate() },
            ])
          }
        />
      ) : null}
    </Screen>
  );
}
