import { format } from 'date-fns';
import { useRouter } from 'expo-router';
import { Check, Crown } from 'lucide-react-native';
import { useState } from 'react';
import { Alert, Linking, Pressable, Text, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { Txt } from '@/components/ui/text';
import {
  useCancelSubscription,
  useRestorePurchase,
  useSubscribe,
  useSubscription,
} from '@/features/engagement/hooks';
import { toApiError } from '@/lib/api';
import { sampled } from '@/theme/tokens';

const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`;

/**
 * Placeholders — neither has been confirmed for this project. Set both before
 * shipping: a dead support address is worse than no link at all.
 */
const SUPPORT_EMAIL = 'support@nehoapp.com';
const STORE_SUBSCRIPTIONS_URL = 'https://play.google.com/store/account/subscriptions';

/**
 * NÉHO Beyond (Figma "Subscription"). One paid tier in three billing periods —
 * there is no feature ladder, so every plan grants the same benefits and differs
 * only in price per month.
 */
export default function SubscriptionScreen() {
  const router = useRouter();
  const { data, isLoading } = useSubscription();
  const subscribe = useSubscribe();
  const cancel = useCancelSubscription();
  const restore = useRestorePurchase();

  const [selected, setSelected] = useState<string | null>(null);
  const [error, setError] = useState<string>();

  const active = data?.isActive ?? false;
  const sub = data?.subscription;
  const plans = data?.plans ?? [];
  const chosen = selected ?? plans.find((p) => p.isMostPopular)?.id ?? plans[0]?.id ?? null;

  async function run(fn: () => Promise<unknown>) {
    setError(undefined);
    try {
      await fn();
    } catch (err) {
      setError(toApiError(err).message);
    }
  }

  return (
    <Screen scroll edges={['top', 'bottom']} contentClassName="gap-5 pt-2">
      <View className="flex-row items-center justify-between">
        <Txt variant="title" className="text-2xl">
          {data?.name ?? 'NÉHO Beyond'}
        </Txt>
        <Pressable onPress={() => router.back()} accessibilityRole="button">
          <Txt variant="label">Close</Txt>
        </Pressable>
      </View>

      {/* The hero card, with the design's Active / Inactive badge. */}
      <View className="gap-2 rounded-[24px] bg-primary-600 p-5">
        <View className="flex-row items-start justify-between">
          <Text className="font-body-semibold text-xl text-ink-50">
            {data?.name ?? 'NÉHO Beyond'}
          </Text>
          <View className={`rounded-full px-3 py-1 ${active ? 'bg-success' : 'bg-danger'}`}>
            <Text className="font-body-medium text-2xs text-ink-50">
              {active ? 'Active' : 'Inactive'}
            </Text>
          </View>
        </View>

        <Text className="font-sans text-sm text-ink-300">
          {active
            ? 'Unlimited access to all premium insights.'
            : 'Unlock unlimited access to insights and reports.'}
        </Text>
      </View>

      {/* No payment is taken anywhere in this flow. */}
      <View className="rounded-md border border-ink-300 bg-ink-100 p-4">
        <Txt variant="caption">
          Billing is not connected yet. Choosing a plan grants it immediately for testing and
          charges nothing.
        </Txt>
      </View>

      {sub?.expiresAt ? (
        <View className="flex-row items-center gap-3 rounded-[24px] border border-ink-300/30 bg-ink-50 p-4">
          <View className="h-11 w-11 items-center justify-center rounded-full bg-primary-600">
            <Crown size={18} color={sampled.canvas} />
          </View>
          <View className="flex-1">
            <Text className="font-body-medium text-sm text-ink-900">
              {sub.periodMonths === 1 ? 'Monthly' : `${sub.periodMonths}-month`} plan
            </Text>
            <Txt variant="caption">
              {sub.status === 'CANCELLED' ? 'Ends' : active ? 'Renews' : 'Ended'} on{' '}
              {format(new Date(sub.expiresAt), 'd MMMM yyyy')}
            </Txt>
          </View>
        </View>
      ) : null}

      {isLoading ? <Txt variant="body">Loading…</Txt> : null}

      <View className="gap-3 rounded-[24px] border border-ink-300/30 bg-ink-50 p-4">
        <Text className="font-body-medium text-sm text-ink-900">
          {active ? 'Your membership benefits' : 'What you get'}
        </Text>
        {(data?.benefits ?? []).map((benefit) => (
          <View key={benefit} className="flex-row items-center gap-3">
            <View className="h-8 w-8 items-center justify-center rounded-full bg-ink-300/10">
              <Check size={14} color={sampled.textPrimary} />
            </View>
            <Txt variant="body" className="flex-1">
              {benefit}
            </Txt>
          </View>
        ))}
      </View>

      <View className="gap-3">
        <Txt variant="label">Choose your plan</Txt>
        <View className="flex-row gap-2">
          {plans.map((plan) => {
            const isChosen = chosen === plan.id;
            return (
              <Pressable
                key={plan.id}
                accessibilityRole="radio"
                accessibilityState={{ selected: isChosen }}
                onPress={() => setSelected(plan.id)}
                className={`flex-1 items-center gap-1 rounded-2xl border p-3 ${
                  isChosen ? 'border-primary-600' : 'border-ink-300'
                }`}
              >
                {plan.isMostPopular ? (
                  <View className="rounded-full bg-primary-600 px-2 py-0.5">
                    <Text className="font-body-medium text-2xs text-ink-50">Most popular</Text>
                  </View>
                ) : null}

                <Text className="font-sans text-xs text-ink-500">
                  {plan.months} month{plan.months > 1 ? 's' : ''}
                </Text>
                <Text className="font-body-semibold text-lg text-ink-900">
                  {inr(plan.perMonthInr)}
                </Text>
                <Text className="font-sans text-2xs text-ink-500">/mo</Text>

                <Text className="font-sans text-2xs text-ink-500">
                  {plan.months === 1 ? 'Billed monthly' : `billed ${inr(plan.totalInr)}`}
                </Text>

                {plan.savingPercent > 0 ? (
                  <View className="mt-1 rounded-md bg-primary-600 px-2 py-1">
                    <Text className="font-body-medium text-2xs text-ink-50">
                      Save {plan.savingPercent}%
                    </Text>
                  </View>
                ) : null}
              </Pressable>
            );
          })}
        </View>
      </View>

      {error ? (
        <Txt variant="caption" className="text-danger">
          {error}
        </Txt>
      ) : null}

      <Button
        title={active ? 'Renew membership' : 'Start NÉHO Beyond'}
        disabled={!chosen}
        loading={subscribe.isPending}
        onPress={() => chosen && void run(() => subscribe.mutateAsync(chosen))}
      />

      <Button
        title="Restore purchase"
        variant="secondary"
        loading={restore.isPending}
        onPress={() =>
          void run(async () => {
            const state = await restore.mutateAsync();
            Alert.alert(
              'Restore purchase',
              state.isActive
                ? `${state.name} is active on this account.`
                : 'No active membership found on this account.',
            );
          })
        }
      />

      {active && sub?.status === 'ACTIVE' ? (
        <Button
          title="Cancel membership"
          variant="ghost"
          loading={cancel.isPending}
          onPress={() =>
            Alert.alert('Cancel membership?', 'You keep your benefits until the period ends.', [
              { text: 'Keep it', style: 'cancel' },
              {
                text: 'Cancel',
                style: 'destructive',
                onPress: () => void run(() => cancel.mutateAsync()),
              },
            ])
          }
        />
      ) : null}

      {/* Billing lives with the store, not with us: cancelling or changing a
          card has to happen there, so this hands the user off rather than
          pretending the app can do it. */}
      <Button
        title="Manage Your Subscription"
        variant="secondary"
        onPress={() => void Linking.openURL(STORE_SUBSCRIPTIONS_URL)}
      />

      <Pressable
        accessibilityRole="link"
        onPress={() => void Linking.openURL(`mailto:${SUPPORT_EMAIL}`)}
      >
        <Txt variant="caption" className="text-center">
          Need help with your subscription?{' '}
          <Txt variant="caption" className="text-ink-900">
            Contact Support
          </Txt>
        </Txt>
      </Pressable>
    </Screen>
  );
}
