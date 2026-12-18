import { format } from 'date-fns';
import { useRouter } from 'expo-router';
import {
  CalendarHeart,
  ChevronLeft,
  Clock,
  Info,
  MapPin,
  Moon,
  Pencil,
  Sparkles,
  Sunrise,
  SunMedium,
} from 'lucide-react-native';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/button';
import { Txt } from '@/components/ui/text';
import { useMyProfile } from '@/features/profile/hooks';
import { sampled } from '@/theme/tokens';

const NOT_SET = 'Not set';

/** `birthTimeMinutes` is minutes past midnight, local to the birth place. */
function timeOfBirth(minutes: number | null): string {
  if (minutes === null) return NOT_SET;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${String(h12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${suffix}`;
}

/**
 * The design's Vedic Vault: the three birth inputs, then what the chart makes of
 * them.
 *
 * Every placement renders whatever `lib/chart.ts` returned and nothing more — it
 * yields null for anything it cannot compute, and the rule there is that a
 * missing placement shows as missing rather than being filled in with a guess.
 * That is also why the precision note only appears when the Moon was placed at
 * local noon for want of a birth time.
 */
export default function VedicVaultScreen() {
  const router = useRouter();
  const { data: profile, isLoading } = useMyProfile();

  if (isLoading) {
    return (
      <SafeAreaView edges={['top']} className="flex-1 items-center justify-center bg-ink-50">
        <ActivityIndicator size="large" color={sampled.action} />
      </SafeAreaView>
    );
  }

  const chart = profile?.chart;

  const placements = [
    { Icon: Sparkles, label: 'Nakshatra', value: chart?.nakshatra ?? null },
    { Icon: Moon, label: 'Moon Sign', value: chart?.moon ?? null },
    { Icon: SunMedium, label: 'Sun Sign', value: chart?.sun ?? null },
    { Icon: Sunrise, label: 'Ascendant', value: chart?.rising ?? null },
  ];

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
          Vedic vault
        </Txt>
      </View>

      <ScrollView contentContainerClassName="gap-4 px-5 pb-10" showsVerticalScrollIndicator={false}>
        <View>
          <BirthRow
            Icon={CalendarHeart}
            label="Date of Birth"
            value={
              profile?.dateOfBirth ? format(new Date(profile.dateOfBirth), 'd MMMM yyyy') : NOT_SET
            }
            onPress={() => router.push('/(onboarding)/birth')}
          />
          <BirthRow
            Icon={Clock}
            label="Time of Birth"
            value={timeOfBirth(profile?.birthTimeMinutes ?? null)}
            onPress={() => router.push('/(onboarding)/birth')}
          />
          <BirthRow
            Icon={MapPin}
            label="Place of Birth"
            value={profile?.birthPlace ?? NOT_SET}
            onPress={() => router.push('/(onboarding)/birth')}
            last
          />
        </View>

        <View className="rounded-2xl border border-ink-200 p-4">
          <View className="flex-row flex-wrap">
            {placements.map(({ Icon, label, value }) => (
              <View key={label} className="w-1/2 flex-row items-center gap-2.5 py-2.5">
                <Icon size={18} color={sampled.textPrimary} />
                <View className="flex-1">
                  <Text className="font-body-semibold text-sm text-ink-900">{label}</Text>
                  <Txt variant="caption">{value ?? NOT_SET}</Txt>
                </View>
              </View>
            ))}
          </View>

          <View className="mt-2 flex-row items-center gap-1.5">
            <Info size={12} color={sampled.textMuted} />
            <Txt variant="caption">Calculated using vedic astrology</Txt>
          </View>

          {chart?.precision === 'approximate' ? (
            <Txt variant="caption" className="mt-1.5">
              Add your exact birth time for a precise Moon and Ascendant.
            </Txt>
          ) : null}
        </View>

        <View className="gap-3 rounded-2xl bg-primary-600 p-5">
          <Text className="text-center font-body-semibold text-lg text-ink-50">
            Unlock deeper personal insights
          </Text>
          <Text className="text-center font-sans text-xs text-ink-300">
            Explore deep insights about your mindset, emotions, strengths, growth areas and more.
          </Text>
          <Button
            title="Unlock Insights"
            variant="secondary"
            onPress={() => router.push('/karma')}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function BirthRow({
  Icon,
  label,
  value,
  onPress,
  last = false,
}: {
  Icon: typeof MapPin;
  label: string;
  value: string;
  onPress: () => void;
  last?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}, ${value}`}
      onPress={onPress}
      className={`flex-row items-center gap-3 py-3.5 active:opacity-60 ${
        last ? '' : 'border-b border-ink-200'
      }`}
    >
      <View className="h-9 w-9 items-center justify-center rounded-full bg-ink-300/10">
        <Icon size={16} color={sampled.textPrimary} />
      </View>

      <View className="flex-1 gap-0.5">
        <Text className="font-body-semibold text-sm text-ink-900">{label}</Text>
        <Txt variant="caption">{value}</Txt>
      </View>

      <Pencil size={16} color={sampled.textMuted} />
    </Pressable>
  );
}
