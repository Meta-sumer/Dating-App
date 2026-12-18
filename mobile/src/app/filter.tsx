import { useRouter } from 'expo-router';
import {
  ChevronRight,
  Compass,
  Dumbbell,
  GraduationCap,
  Heart,
  MapPin,
  Ruler,
  Salad,
  Sparkles,
  Users,
  Wine,
} from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { OptionSheet } from '@/components/filters/option-sheet';
import { RangeSheet } from '@/components/filters/range-sheet';
import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { Txt } from '@/components/ui/text';
import { useSubscription } from '@/features/engagement/hooks';
import {
  DIET,
  DRINKING,
  EDUCATION,
  KIDS,
  RELATIONSHIP_INTENTS,
  SMOKING,
  WORKOUT,
} from '@/features/profile/labels';
import { useMyProfile, useSavePreferences } from '@/features/profile/hooks';
import { toApiError } from '@/lib/api';
import { sampled } from '@/theme/tokens';
import type {
  Diet,
  EducationLevel,
  Frequency,
  Gender,
  KidsPreference,
  RelationshipIntent,
} from '@/types/api';

const GENDERS: { value: Gender; label: string }[] = [
  { value: 'FEMALE', label: 'Women' },
  { value: 'MALE', label: 'Men' },
  { value: 'NON_BINARY', label: 'Non-binary' },
  { value: 'OTHER', label: 'Everyone else' },
];

const INTENT_ICON: Record<RelationshipIntent, typeof Heart> = {
  LONG_TERM: Heart,
  CASUAL: Sparkles,
  EXPLORING: Compass,
};

/** Defaults the server itself falls back to — what "Reset" returns you to. */
const DEFAULTS = {
  minAge: 18,
  maxAge: 50,
  maxDistanceKm: 50,
};

const AGE_MIN = 18;
const AGE_MAX = 60;
const DISTANCE_MAX = 200;
const HEIGHT_MIN = 140;
const HEIGHT_MAX = 210;

/** Which sub-sheet is open, if any. */
type Sheet =
  | null
  | 'distance'
  | 'age'
  | 'height'
  | 'smoking'
  | 'workout'
  | 'drinking'
  | 'diet'
  | 'education'
  | 'kids';

export default function FilterScreen() {
  const router = useRouter();
  const { data: profile } = useMyProfile();
  const { data: subscription } = useSubscription();
  const save = useSavePreferences();

  const advanced = subscription?.entitlements.canUseAdvancedFilters ?? false;

  const [interestedIn, setInterestedIn] = useState<Gender[]>([]);
  const [age, setAge] = useState<[number, number]>([DEFAULTS.minAge, DEFAULTS.maxAge]);
  const [maxDistanceKm, setMaxDistanceKm] = useState(DEFAULTS.maxDistanceKm);
  const [height, setHeight] = useState<[number | null, number | null]>([null, null]);
  const [educationIn, setEducationIn] = useState<EducationLevel[]>([]);
  const [drinkingIn, setDrinkingIn] = useState<Frequency[]>([]);
  const [smokingIn, setSmokingIn] = useState<Frequency[]>([]);
  const [workoutIn, setWorkoutIn] = useState<Frequency[]>([]);
  const [kidsIn, setKidsIn] = useState<KidsPreference[]>([]);
  const [dietIn, setDietIn] = useState<Diet[]>([]);
  const [intentionsIn, setIntentionsIn] = useState<RelationshipIntent[]>([]);
  const [requirePrompts, setRequirePrompts] = useState(false);

  const [sheet, setSheet] = useState<Sheet>(null);
  const [error, setError] = useState<string>();

  useEffect(() => {
    const p = profile?.preference;
    if (!p) return;
    setInterestedIn(p.interestedIn);
    setAge([p.minAge, p.maxAge]);
    setMaxDistanceKm(p.maxDistanceKm);
    setHeight([p.minHeightCm, p.maxHeightCm]);
    setEducationIn(p.educationIn);
    setDrinkingIn(p.drinkingIn);
    setSmokingIn(p.smokingIn);
    setWorkoutIn(p.workoutIn);
    setKidsIn(p.kidsIn);
    setDietIn(p.dietIn);
    setIntentionsIn(p.intentionsIn);
    setRequirePrompts(p.requirePrompts);
  }, [profile]);

  /**
   * The sheets are single-select (the design draws radios), while the API stores
   * a list. `null` is "No Preference", which is the empty list.
   */
  const one = <T,>(list: T[]): T | null => list[0] ?? null;
  const asList = <T,>(v: T | null): T[] => (v === null ? [] : [v]);

  function labelFor<T extends string>(list: T[], options: { value: T; label: string }[]) {
    const v = one(list);
    return v === null ? 'No Preference' : (options.find((o) => o.value === v)?.label ?? 'No Preference');
  }

  function reset() {
    setAge([DEFAULTS.minAge, DEFAULTS.maxAge]);
    setMaxDistanceKm(DEFAULTS.maxDistanceKm);
    setHeight([null, null]);
    setEducationIn([]);
    setDrinkingIn([]);
    setSmokingIn([]);
    setWorkoutIn([]);
    setKidsIn([]);
    setDietIn([]);
    setIntentionsIn([]);
    setRequirePrompts(false);
    // `interestedIn` survives Reset on purpose: who you want to see is not a
    // filter you tune, and clearing it would empty the deck outright.
  }

  async function onSave() {
    setError(undefined);
    try {
      await save.mutateAsync({
        interestedIn: interestedIn.length > 0 ? interestedIn : undefined,
        minAge: age[0],
        maxAge: age[1],
        maxDistanceKm,
        // Advanced filters go up only when the plan allows them, so a downgraded
        // user's stale values are not silently re-saved on every visit.
        ...(advanced
          ? {
              minHeightCm: height[0],
              maxHeightCm: height[1],
              educationIn,
              drinkingIn,
              smokingIn,
              workoutIn,
              kidsIn,
              dietIn,
              intentionsIn,
              requirePrompts,
            }
          : {}),
      });
      router.back();
    } catch (err) {
      setError(toApiError(err).message);
    }
  }

  return (
    <Screen scroll edges={['top', 'bottom']} contentClassName="gap-5 pt-2">
      <View className="flex-row items-center justify-between">
        <Txt variant="title" className="text-2xl">
          Filters
        </Txt>
        <Pressable onPress={reset} accessibilityRole="button" hitSlop={8}>
          <Txt variant="caption">Reset</Txt>
        </Pressable>
      </View>

      <View className="gap-2">
        <Txt variant="label">Show me</Txt>
        <View className="flex-row flex-wrap gap-2">
          {GENDERS.map((g) => {
            const active = interestedIn.includes(g.value);
            return (
              <Pressable
                key={g.value}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: active }}
                onPress={() =>
                  setInterestedIn((prev) =>
                    prev.includes(g.value) ? prev.filter((v) => v !== g.value) : [...prev, g.value],
                  )
                }
                className={`rounded-full px-3.5 py-2 ${active ? 'bg-primary-600' : 'bg-ink-300/10'}`}
              >
                <Text
                  className={`font-body-medium text-xs ${active ? 'text-ink-50' : 'text-ink-500'}`}
                >
                  {g.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <Card title="Essentials">
        <Row
          Icon={MapPin}
          label="Distance"
          value={`Within ${maxDistanceKm} Km`}
          onPress={() => setSheet('distance')}
        />
        <Row
          Icon={Users}
          label="Age Range"
          value={`${age[0]} - ${age[1]} years`}
          onPress={() => setSheet('age')}
          last
        />
      </Card>

      {!advanced ? (
        <Pressable
          onPress={() => router.push('/subscription')}
          className="gap-1 rounded-2xl border border-ink-300 bg-ink-100 p-4"
        >
          <Txt variant="label">Advanced filters are on Premium</Txt>
          <Txt variant="caption">
            Height, intentions, diet, education and lifestyle filters. Tap to see plans.
          </Txt>
        </Pressable>
      ) : (
        <>
          <Card title="Lifestyle">
            <Row
              Icon={Sparkles}
              label="Smoking"
              value={labelFor(smokingIn, SMOKING)}
              onPress={() => setSheet('smoking')}
            />
            <Row
              Icon={Wine}
              label="Drinking"
              value={labelFor(drinkingIn, DRINKING)}
              onPress={() => setSheet('drinking')}
            />
            <Row
              Icon={Dumbbell}
              label="Exercise"
              value={labelFor(workoutIn, WORKOUT)}
              onPress={() => setSheet('workout')}
            />
            <Row
              Icon={Salad}
              label="Diet"
              value={labelFor(dietIn, DIET)}
              onPress={() => setSheet('diet')}
            />
            <Row
              Icon={GraduationCap}
              label="Education"
              value={labelFor(educationIn, EDUCATION)}
              onPress={() => setSheet('education')}
            />
            <Row
              Icon={Users}
              label="Children"
              value={labelFor(kidsIn, KIDS)}
              onPress={() => setSheet('kids')}
            />
            <Row
              Icon={Ruler}
              label="Height"
              value={
                height[0] === null && height[1] === null
                  ? 'No Preference'
                  : `${height[0] ?? HEIGHT_MIN} - ${height[1] ?? HEIGHT_MAX} cm`
              }
              onPress={() => setSheet('height')}
              last
            />
          </Card>

          <Card title="Relationship Intentions">
            <View className="flex-row gap-3 px-4 pb-4">
              {RELATIONSHIP_INTENTS.map((intent) => {
                const Icon = INTENT_ICON[intent.value];
                const active = one(intentionsIn) === intent.value;
                return (
                  <Pressable
                    key={intent.value}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: active }}
                    onPress={() => setIntentionsIn(active ? [] : [intent.value])}
                    className={`flex-1 items-center gap-2 rounded-2xl border p-3 ${
                      active ? 'border-primary-600 bg-ink-100' : 'border-ink-200'
                    }`}
                  >
                    <View
                      className={`h-4 w-4 self-end rounded-full border ${
                        active ? 'border-primary-600 bg-primary-600' : 'border-ink-300'
                      }`}
                    />
                    <Icon size={20} color={sampled.textPrimary} />
                    <Text className="text-center font-sans text-2xs text-ink-900">
                      {intent.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </Card>

          <Pressable
            accessibilityRole="switch"
            accessibilityState={{ checked: requirePrompts }}
            onPress={() => setRequirePrompts((v) => !v)}
            className="flex-row items-center justify-between rounded-2xl border border-ink-200 px-4 py-3.5"
          >
            <Txt variant="label">Only show profiles with prompts</Txt>
            <View
              className={`h-6 w-11 justify-center rounded-full px-0.5 ${
                requirePrompts ? 'bg-primary-600' : 'bg-ink-300'
              }`}
            >
              <View
                className={`h-5 w-5 rounded-full bg-ink-50 ${requirePrompts ? 'self-end' : 'self-start'}`}
              />
            </View>
          </Pressable>
        </>
      )}

      {error ? (
        <Txt variant="caption" className="text-danger">
          {error}
        </Txt>
      ) : null}

      <Button title="Continue" onPress={onSave} loading={save.isPending} />

      <RangeSheet
        visible={sheet === 'distance'}
        title="Distance"
        single
        min={1}
        max={DISTANCE_MAX}
        value={[1, maxDistanceKm]}
        formatLow={() => ''}
        formatHigh={(v) => `Within ${v} Km`}
        onApply={([, hi]) => {
          setMaxDistanceKm(hi);
          setSheet(null);
        }}
        onClose={() => setSheet(null)}
      />

      <RangeSheet
        visible={sheet === 'age'}
        title="Age Range"
        min={AGE_MIN}
        max={AGE_MAX}
        value={age}
        formatLow={(v) => `${v} years`}
        formatHigh={(v) => (v >= AGE_MAX ? `${AGE_MAX}+ years` : `${v} years`)}
        onApply={(next) => {
          setAge(next);
          setSheet(null);
        }}
        onClose={() => setSheet(null)}
      />

      <RangeSheet
        visible={sheet === 'height'}
        title="Height"
        min={HEIGHT_MIN}
        max={HEIGHT_MAX}
        value={[height[0] ?? HEIGHT_MIN, height[1] ?? HEIGHT_MAX]}
        formatLow={(v) => `${v} cm`}
        formatHigh={(v) => `${v} cm`}
        onApply={([lo, hi]) => {
          // Back to "no constraint" when the range is left wide open, so the
          // server is not handed bounds that filter nothing.
          setHeight([lo === HEIGHT_MIN ? null : lo, hi === HEIGHT_MAX ? null : hi]);
          setSheet(null);
        }}
        onClose={() => setSheet(null)}
      />

      <OptionSheet
        visible={sheet === 'smoking'}
        title="Smoking"
        options={SMOKING}
        selected={one(smokingIn)}
        onSelect={(v) => setSmokingIn(asList(v))}
        onClose={() => setSheet(null)}
      />

      <OptionSheet
        visible={sheet === 'drinking'}
        title="Drinking"
        options={DRINKING}
        selected={one(drinkingIn)}
        onSelect={(v) => setDrinkingIn(asList(v))}
        onClose={() => setSheet(null)}
      />

      <OptionSheet
        visible={sheet === 'workout'}
        title="Exercise"
        options={WORKOUT}
        selected={one(workoutIn)}
        onSelect={(v) => setWorkoutIn(asList(v))}
        onClose={() => setSheet(null)}
      />

      <OptionSheet
        visible={sheet === 'diet'}
        title="Diet"
        options={DIET}
        selected={one(dietIn)}
        onSelect={(v) => setDietIn(asList(v))}
        onClose={() => setSheet(null)}
      />

      <OptionSheet
        visible={sheet === 'education'}
        title="Education"
        options={EDUCATION}
        selected={one(educationIn)}
        onSelect={(v) => setEducationIn(asList(v))}
        onClose={() => setSheet(null)}
      />

      <OptionSheet
        visible={sheet === 'kids'}
        title="Children"
        options={KIDS}
        selected={one(kidsIn)}
        onSelect={(v) => setKidsIn(asList(v))}
        onClose={() => setSheet(null)}
      />
    </Screen>
  );
}

/** A titled group of rows — the design's rounded cards. */
function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View className="rounded-2xl border border-ink-200">
      <Txt variant="label" className="px-4 pb-1 pt-4">
        {title}
      </Txt>
      {children}
    </View>
  );
}

function Row({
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
      className={`flex-row items-center gap-3 px-4 py-3.5 active:bg-ink-100 ${
        last ? 'rounded-b-2xl' : 'border-b border-ink-200'
      }`}
    >
      <View className="h-9 w-9 items-center justify-center rounded-full bg-ink-300/10">
        <Icon size={16} color={sampled.textPrimary} />
      </View>

      <View className="flex-1 gap-0.5">
        <Text className="font-body-medium text-sm text-ink-900">{label}</Text>
        <Txt variant="caption">{value}</Txt>
      </View>

      <ChevronRight size={18} color={sampled.textMuted} />
    </Pressable>
  );
}
