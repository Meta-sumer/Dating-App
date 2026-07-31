import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Screen } from '@/components/ui/screen';
import { Txt } from '@/components/ui/text';
import { useSubscription } from '@/features/engagement/hooks';
import { DRINKING, EDUCATION, KIDS, SMOKING } from '@/features/profile/labels';
import { useMyProfile, useSavePreferences } from '@/features/profile/hooks';
import { toApiError } from '@/lib/api';
import type { EducationLevel, Frequency, Gender, KidsPreference } from '@/types/api';

const GENDERS: { value: Gender; label: string }[] = [
  { value: 'FEMALE', label: 'Women' },
  { value: 'MALE', label: 'Men' },
  { value: 'NON_BINARY', label: 'Non-binary' },
  { value: 'OTHER', label: 'Everyone else' },
];

export default function FilterScreen() {
  const router = useRouter();
  const { data: profile } = useMyProfile();
  const { data: subscription } = useSubscription();
  const save = useSavePreferences();

  const advanced = subscription?.entitlements.canUseAdvancedFilters ?? false;

  const [interestedIn, setInterestedIn] = useState<Gender[]>([]);
  const [minAge, setMinAge] = useState('18');
  const [maxAge, setMaxAge] = useState('50');
  const [maxDistanceKm, setMaxDistanceKm] = useState('50');
  const [minHeightCm, setMinHeightCm] = useState('');
  const [maxHeightCm, setMaxHeightCm] = useState('');
  const [educationIn, setEducationIn] = useState<EducationLevel[]>([]);
  const [drinkingIn, setDrinkingIn] = useState<Frequency[]>([]);
  const [smokingIn, setSmokingIn] = useState<Frequency[]>([]);
  const [kidsIn, setKidsIn] = useState<KidsPreference[]>([]);
  const [requirePrompts, setRequirePrompts] = useState(false);
  const [error, setError] = useState<string>();

  useEffect(() => {
    const p = profile?.preference;
    if (!p) return;
    setInterestedIn(p.interestedIn);
    setMinAge(String(p.minAge));
    setMaxAge(String(p.maxAge));
    setMaxDistanceKm(String(p.maxDistanceKm));
    setMinHeightCm(p.minHeightCm === null ? '' : String(p.minHeightCm));
    setMaxHeightCm(p.maxHeightCm === null ? '' : String(p.maxHeightCm));
    setEducationIn(p.educationIn);
    setDrinkingIn(p.drinkingIn);
    setSmokingIn(p.smokingIn);
    setKidsIn(p.kidsIn);
    setRequirePrompts(p.requirePrompts);
  }, [profile]);

  function toggle<T>(list: T[], set: (v: T[]) => void, value: T) {
    set(list.includes(value) ? list.filter((v) => v !== value) : [...list, value]);
  }

  const num = (v: string) => (v.trim() === '' ? null : Number(v));

  async function onSave() {
    setError(undefined);
    try {
      await save.mutateAsync({
        interestedIn: interestedIn.length > 0 ? interestedIn : undefined,
        minAge: Number(minAge),
        maxAge: Number(maxAge),
        maxDistanceKm: Number(maxDistanceKm),
        // Advanced filters are only sent when the plan allows them, so a
        // downgraded user's stale values are not re-saved on every visit.
        ...(advanced
          ? {
              minHeightCm: num(minHeightCm),
              maxHeightCm: num(maxHeightCm),
              educationIn,
              drinkingIn,
              smokingIn,
              kidsIn,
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
    <Screen scroll edges={['top', 'bottom']} contentClassName="gap-6 pt-2">
      <View className="flex-row items-center justify-between">
        <Txt variant="title" className="text-2xl">
          Filters
        </Txt>
        <Pressable onPress={() => router.back()} accessibilityRole="button">
          <Txt variant="label">Close</Txt>
        </Pressable>
      </View>

      <Section title="Show me">
        <Chips
          options={GENDERS}
          selected={interestedIn}
          onToggle={(v) => toggle(interestedIn, setInterestedIn, v)}
        />
      </Section>

      <View className="flex-row gap-3">
        <Field
          label="Min age"
          className="flex-1"
          value={minAge}
          onChangeText={(v) => setMinAge(v.replace(/\D/g, ''))}
          keyboardType="number-pad"
          maxLength={3}
        />
        <Field
          label="Max age"
          className="flex-1"
          value={maxAge}
          onChangeText={(v) => setMaxAge(v.replace(/\D/g, ''))}
          keyboardType="number-pad"
          maxLength={3}
        />
      </View>

      <Field
        label="Maximum distance (km)"
        value={maxDistanceKm}
        onChangeText={(v) => setMaxDistanceKm(v.replace(/\D/g, ''))}
        keyboardType="number-pad"
        maxLength={3}
      />

      {!advanced ? (
        <Pressable
          onPress={() => router.push('/subscription')}
          className="gap-1 rounded-md border border-ink-300 bg-ink-100 p-4"
        >
          <Txt variant="label">Advanced filters are on Premium</Txt>
          <Txt variant="caption">
            Height, education, lifestyle and prompt filters. Tap to see plans.
          </Txt>
        </Pressable>
      ) : (
        <>
          <View className="flex-row gap-3">
            <Field
              label="Min height (cm)"
              className="flex-1"
              value={minHeightCm}
              onChangeText={(v) => setMinHeightCm(v.replace(/\D/g, ''))}
              keyboardType="number-pad"
              maxLength={3}
              placeholder="Any"
            />
            <Field
              label="Max height (cm)"
              className="flex-1"
              value={maxHeightCm}
              onChangeText={(v) => setMaxHeightCm(v.replace(/\D/g, ''))}
              keyboardType="number-pad"
              maxLength={3}
              placeholder="Any"
            />
          </View>

          <Section title="Education">
            <Chips
              options={EDUCATION}
              selected={educationIn}
              onToggle={(v) => toggle(educationIn, setEducationIn, v)}
            />
          </Section>

          <Section title="Drinking">
            <Chips
              options={DRINKING}
              selected={drinkingIn}
              onToggle={(v) => toggle(drinkingIn, setDrinkingIn, v)}
            />
          </Section>

          <Section title="Smoking">
            <Chips
              options={SMOKING}
              selected={smokingIn}
              onToggle={(v) => toggle(smokingIn, setSmokingIn, v)}
            />
          </Section>

          <Section title="Children">
            <Chips options={KIDS} selected={kidsIn} onToggle={(v) => toggle(kidsIn, setKidsIn, v)} />
          </Section>

          <Pressable
            accessibilityRole="switch"
            accessibilityState={{ checked: requirePrompts }}
            onPress={() => setRequirePrompts((v) => !v)}
            className="flex-row items-center justify-between rounded-md border border-ink-300 px-5 py-3"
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

      <Button title="Apply filters" onPress={onSave} loading={save.isPending} />
    </Screen>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View className="gap-2">
      <Txt variant="label">{title}</Txt>
      {children}
    </View>
  );
}

function Chips<T extends string>({
  options,
  selected,
  onToggle,
}: {
  options: { value: T; label: string }[];
  selected: T[];
  onToggle: (value: T) => void;
}) {
  return (
    <View className="flex-row flex-wrap gap-2">
      {options.map((o) => {
        const active = selected.includes(o.value);
        return (
          <Pressable
            key={o.value}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: active }}
            onPress={() => onToggle(o.value)}
            className={`rounded-full px-3.5 py-2 ${active ? 'bg-primary-600' : 'bg-ink-300/10'}`}
          >
            <Text className={`font-body-medium text-xs ${active ? 'text-ink-50' : 'text-ink-500'}`}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
