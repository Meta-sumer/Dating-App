import { useRouter } from 'expo-router';
import {
  ChevronLeft,
  CircleCheck,
  ClipboardList,
  Info,
  Scan,
  Sparkles,
  UserRoundSearch,
  X,
} from 'lucide-react-native';
import { useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/button';
import { Txt } from '@/components/ui/text';
import {
  useBuyKarmaPack,
  useKarma,
  useSubscribe,
  useSubscription,
} from '@/features/engagement/hooks';
import { toApiError } from '@/lib/api';
import { sampled } from '@/theme/tokens';
import type { KarmaState, UnlockKind } from '@/types/api';

/**
 * The four things Karma buys, in the design's order.
 *
 * Prices come from `costs` on the response rather than the design's flat 50 —
 * the server is what actually charges, and a screen that advertises a different
 * number than it debits is worse than one that looks slightly off the mock.
 */
const UNLOCKS: { kind: UnlockKind; Icon: typeof Sparkles; label: string; detail: string }[] = [
  {
    kind: 'PROFILE_REVEAL',
    Icon: UserRoundSearch,
    label: 'Unlock Curated Profiles',
    detail: 'Access more compatible profiles beyond daily unlocks.',
  },
  {
    kind: 'INSIGHT',
    Icon: Sparkles,
    label: 'Unlock Deep Insights',
    detail: 'Explore emotional compatibility, mindset alignment and risk resilience.',
  },
  {
    kind: 'RECENT_INTEREST',
    Icon: Scan,
    label: 'Unlock Recent Interest',
    detail: 'See who liked your profile in the last 12 hours.',
  },
  {
    kind: 'COMPATIBILITY_REPORT',
    Icon: ClipboardList,
    label: 'Unlock Personal Insights',
    detail: 'Understand your emotional patterns and behavioral tendencies more deeply.',
  },
];

type Tab = 'coins' | 'beyond';

export default function KarmaScreen() {
  const router = useRouter();
  const { data: karma, isLoading } = useKarma();
  const { data: subscription } = useSubscription();
  const buyPack = useBuyKarmaPack();
  const subscribe = useSubscribe();

  const [tab, setTab] = useState<Tab>('coins');
  const [sheet, setSheet] = useState<null | Tab>(null);
  const [error, setError] = useState<string>();

  const plans = subscription?.plans ?? [];
  const [planId, setPlanId] = useState<string | null>(null);
  const chosen = planId ?? plans.find((p) => p.isMostPopular)?.id ?? plans[0]?.id ?? null;

  async function onBuyPack(packId: string) {
    setError(undefined);
    try {
      await buyPack.mutateAsync(packId);
    } catch (err) {
      setError(toApiError(err).message);
    }
  }

  async function onSubscribe() {
    if (!chosen) return;
    setError(undefined);
    try {
      await subscribe.mutateAsync(chosen);
    } catch (err) {
      setError(toApiError(err).message);
    }
  }

  if (isLoading) {
    return (
      <SafeAreaView edges={['top']} className="flex-1 items-center justify-center bg-ink-50">
        <ActivityIndicator size="large" color={sampled.action} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView edges={['top']} className="flex-1 bg-ink-50">
      <View className="flex-row items-center gap-3 px-5 pb-3 pt-2">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back"
          onPress={() => router.back()}
          className="h-9 w-9 items-center justify-center rounded-md border border-ink-300"
        >
          <ChevronLeft size={20} color={sampled.textPrimary} />
        </Pressable>
        <Txt variant="title" className="text-xl">
          Karma
        </Txt>
      </View>

      <ScrollView contentContainerClassName="gap-4 px-5 pb-10" showsVerticalScrollIndicator={false}>
        <View className="flex-row items-start justify-between rounded-[20px] bg-primary-600 p-5">
          <View className="gap-0.5">
            <Text className="font-body-semibold text-3xl text-ink-50">{karma?.balance ?? 0}</Text>
            <Text className="font-sans text-xs text-ink-300">Your Karma balance</Text>
          </View>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/karma-history')}
            className="rounded-full border border-ink-300/40 px-3 py-1.5"
          >
            <Text className="font-body-medium text-2xs text-ink-50">View history</Text>
          </Pressable>
        </View>

        <View className="flex-row rounded-full bg-ink-100 p-1">
          <TabButton label="Karma coins" active={tab === 'coins'} onPress={() => setTab('coins')} />
          <TabButton label="Ného Beyond" active={tab === 'beyond'} onPress={() => setTab('beyond')} />
        </View>

        {tab === 'coins' ? (
          <CoinsTab
            karma={karma}
            busy={buyPack.isPending}
            onInfo={() => setSheet('coins')}
            onBuy={(id) => void onBuyPack(id)}
          />
        ) : (
          <BeyondTab
            benefits={subscription?.benefits ?? []}
            isActive={subscription?.isActive ?? false}
            plans={plans}
            chosen={chosen}
            busy={subscribe.isPending}
            onInfo={() => setSheet('beyond')}
            onChoose={setPlanId}
            onSubscribe={() => void onSubscribe()}
          />
        )}

        {error ? (
          <Txt variant="caption" className="text-danger">
            {error}
          </Txt>
        ) : null}
      </ScrollView>

      <InfoSheet
        visible={sheet !== null}
        title={sheet === 'beyond' ? 'Ného Beyond' : 'What You Can Unlock'}
        intro={
          sheet === 'beyond'
            ? 'Get complete access to deeper compatibility, curated profiles and emotional insights across Ného.'
            : undefined
        }
        outro={
          sheet === 'coins' ? 'Use Karma Coins to unlock only what matters to you.' : undefined
        }
        items={
          sheet === 'beyond'
            ? BEYOND_DETAIL
            : UNLOCKS.map((u) => ({ title: u.label.replace('Unlock ', ''), detail: u.detail }))
        }
        onClose={() => setSheet(null)}
      />
    </SafeAreaView>
  );
}

function TabButton({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      onPress={onPress}
      className={`flex-1 items-center rounded-full py-2.5 ${active ? 'bg-primary-600' : ''}`}
    >
      <Text
        className={`font-body-medium text-sm ${active ? 'text-ink-50' : 'text-ink-500'}`}
      >
        {label}
      </Text>
    </Pressable>
  );
}

function CoinsTab({
  karma,
  busy,
  onInfo,
  onBuy,
}: {
  karma: KarmaState | undefined;
  busy: boolean;
  onInfo: () => void;
  onBuy: (packId: string) => void;
}) {
  return (
    <>
      <View className="rounded-2xl border border-ink-200 p-4">
        <View className="flex-row items-center justify-between pb-1">
          <Text className="font-body-semibold text-sm text-ink-900">What Karma coins unlocks</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="What you can unlock" onPress={onInfo} hitSlop={8}>
            <Info size={16} color={sampled.textMuted} />
          </Pressable>
        </View>

        {UNLOCKS.map(({ kind, Icon, label }) => (
          <View key={kind} className="flex-row items-center gap-3 py-3">
            <View className="h-9 w-9 items-center justify-center rounded-full bg-ink-300/10">
              <Icon size={16} color={sampled.textPrimary} />
            </View>
            <Text className="flex-1 font-sans text-sm text-ink-900">{label}</Text>
            <View className="rounded-full bg-primary-600 px-2.5 py-1">
              <Text className="font-body-medium text-2xs text-ink-50">
                {karma?.costs[kind] ?? '—'}
              </Text>
            </View>
          </View>
        ))}
      </View>

      <View className="rounded-2xl border border-ink-200 p-4">
        <Text className="pb-3 font-body-semibold text-sm text-ink-900">Buy Karma coins</Text>

        <View className="flex-row gap-3">
          {(karma?.packs ?? []).map((pack, index) => (
            <Pressable
              key={pack.id}
              accessibilityRole="button"
              disabled={busy}
              onPress={() => onBuy(pack.id)}
              className={`flex-1 items-center gap-2 rounded-2xl border p-3 ${
                index === 1 ? 'border-primary-600' : 'border-ink-200'
              } ${busy ? 'opacity-50' : ''}`}
            >
              {index === 1 ? (
                <View className="rounded-full bg-primary-600 px-2 py-0.5">
                  <Text className="font-body-medium text-2xs text-ink-50">Most popular</Text>
                </View>
              ) : null}
              <Text className="font-body-semibold text-lg text-ink-900">{pack.coins}</Text>
              <Txt variant="caption">Coins</Txt>
              <View className="w-full items-center rounded-md bg-primary-600 py-2">
                <Text className="font-body-medium text-xs text-ink-50">₹{pack.priceInr}</Text>
              </View>
            </Pressable>
          ))}
        </View>
      </View>
    </>
  );
}

function BeyondTab({
  benefits,
  isActive,
  plans,
  chosen,
  busy,
  onInfo,
  onChoose,
  onSubscribe,
}: {
  benefits: string[];
  isActive: boolean;
  plans: { id: string; months: number; totalInr: number; perMonthInr: number; savingPercent: number; isMostPopular: boolean }[];
  chosen: string | null;
  busy: boolean;
  onInfo: () => void;
  onChoose: (id: string) => void;
  onSubscribe: () => void;
}) {
  return (
    <>
      <View className="rounded-2xl border border-ink-200 p-4">
        <View className="flex-row items-center justify-between pb-1">
          <Text className="font-body-semibold text-sm text-ink-900">
            {isActive ? 'Your Membership Benefits' : 'What you get'}
          </Text>
          <Pressable accessibilityRole="button" accessibilityLabel="About Ného Beyond" onPress={onInfo} hitSlop={8}>
            <Info size={16} color={sampled.textMuted} />
          </Pressable>
        </View>

        {benefits.map((benefit) => (
          <View key={benefit} className="flex-row items-center gap-3 py-3">
            <View className="h-9 w-9 items-center justify-center rounded-full bg-ink-300/10">
              <Sparkles size={16} color={sampled.textPrimary} />
            </View>
            <Text className="flex-1 font-sans text-sm text-ink-900">{benefit}</Text>
            <CircleCheck size={18} color={sampled.textPrimary} />
          </View>
        ))}
      </View>

      {isActive ? null : (
        <View className="rounded-2xl border border-ink-200 p-4">
          <Text className="pb-3 font-body-semibold text-sm text-ink-900">Choose Your Plan</Text>

          <View className="flex-row gap-3">
            {plans.map((plan) => {
              const active = plan.id === chosen;
              return (
                <Pressable
                  key={plan.id}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: active }}
                  onPress={() => onChoose(plan.id)}
                  className={`flex-1 items-center gap-1 rounded-2xl border p-3 ${
                    active ? 'border-primary-600' : 'border-ink-200'
                  }`}
                >
                  {plan.isMostPopular ? (
                    <View className="rounded-full bg-primary-600 px-2 py-0.5">
                      <Text className="font-body-medium text-2xs text-ink-50">Most popular</Text>
                    </View>
                  ) : null}
                  <Txt variant="caption">
                    {plan.months} {plan.months === 1 ? 'month' : 'months'}
                  </Txt>
                  <Text className="font-body-semibold text-base text-ink-900">
                    ₹{plan.perMonthInr}
                    <Text className="font-sans text-2xs text-ink-500"> /mo</Text>
                  </Text>
                  <Txt variant="caption">
                    {plan.months === 1 ? 'Billed monthly' : `billed ₹${plan.totalInr}`}
                  </Txt>
                  {plan.savingPercent > 0 ? (
                    <View className="rounded-md bg-primary-600 px-2 py-1">
                      <Text className="font-body-medium text-2xs text-ink-50">
                        Save {plan.savingPercent}%
                      </Text>
                    </View>
                  ) : null}
                </Pressable>
              );
            })}
          </View>

          <Button title="Continue" className="mt-4" loading={busy} onPress={onSubscribe} />
        </View>
      )}
    </>
  );
}

/** The longer descriptions the Beyond sheet shows, per the design. */
const BEYOND_DETAIL = [
  { title: 'Curated Profile Access', detail: 'Unlock all 10 curated profiles without daily restrictions.' },
  {
    title: 'Deep Insights Access',
    detail: 'Explore emotional compatibility, mindset alignment and risk resilience for every connection.',
  },
  { title: 'Recent Interest Access', detail: 'See everyone who liked your profile without limitations.' },
  {
    title: 'Personal Insights Access',
    detail: 'Access your complete emotional and behavioral insight profile anytime.',
  },
  {
    title: 'Compatibility Report Access',
    detail: 'View full compatibility reports across all your connections.',
  },
  {
    title: 'Risk & Resilience Access',
    detail: 'Explore deeper emotional strengths, challenges and relationship patterns freely.',
  },
];

function InfoSheet({
  visible,
  title,
  intro,
  outro,
  items,
  onClose,
}: {
  visible: boolean;
  title: string;
  intro?: string;
  outro?: string;
  items: { title: string; detail: string }[];
  onClose: () => void;
}) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Dismiss"
        onPress={onClose}
        className="flex-1 justify-end bg-primary-900/40"
      >
        <Pressable
          onPress={(e) => e.stopPropagation()}
          className="max-h-[80%] rounded-t-[24px] bg-ink-50 px-5 pb-8 pt-5"
        >
          <View className="flex-row items-center justify-between pb-3">
            <Text className="font-body-semibold text-lg text-ink-900">{title}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} hitSlop={8}>
              <X size={20} color={sampled.textPrimary} />
            </Pressable>
          </View>

          <ScrollView showsVerticalScrollIndicator={false}>
            {intro ? <Txt variant="body" className="pb-4">{intro}</Txt> : null}

            {items.map((item) => (
              <View key={item.title} className="gap-1 pb-4">
                <Text className="font-body-semibold text-sm text-ink-900">{item.title}</Text>
                <Txt variant="body">{item.detail}</Txt>
              </View>
            ))}

            {outro ? <Txt variant="body">{outro}</Txt> : null}
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
