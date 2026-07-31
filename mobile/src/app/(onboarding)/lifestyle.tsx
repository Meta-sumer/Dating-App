import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

import { OnboardingStep } from '@/components/onboarding/step';
import { Txt } from '@/components/ui/text';
import {
  DRINKING,
  EDUCATION,
  KIDS,
  PRONOUNS,
  SMOKING,
  WORKOUT,
} from '@/features/profile/labels';
import { useMyProfile, usePatchProfile, useSaveLifestyle } from '@/features/profile/hooks';
import { toApiError } from '@/lib/api';
import { sampled } from '@/theme/tokens';
import type { EducationLevel, Frequency, KidsPreference } from '@/types/api';

/**
 * The design spreads these across eleven "Lifestyle (basics)" frames. They are
 * one screen here because every answer is optional and skippable — eleven
 * separate screens of optional questions is a drop-off funnel, not a flow.
 */
export default function LifestyleScreen() {
  const router = useRouter();
  const { data: profile } = useMyProfile();
  const save = useSaveLifestyle();
  const patchProfile = usePatchProfile();

  const [bio, setBio] = useState('');
  const [pronouns, setPronouns] = useState<string | null>(null);
  const [educationLevel, setEducationLevel] = useState<EducationLevel | null>(null);
  const [drinking, setDrinking] = useState<Frequency | null>(null);
  const [smoking, setSmoking] = useState<Frequency | null>(null);
  const [workout, setWorkout] = useState<Frequency | null>(null);
  const [kids, setKids] = useState<KidsPreference | null>(null);
  const [error, setError] = useState<string>();

  useEffect(() => {
    if (!profile) return;
    setBio(profile.bio ?? '');
    setPronouns(profile.pronouns);
    setEducationLevel(profile.educationLevel);
    setDrinking(profile.drinking);
    setSmoking(profile.smoking);
    setWorkout(profile.workout);
    setKids(profile.kids);
  }, [profile]);

  async function onContinue() {
    setError(undefined);
    try {
      await save.mutateAsync({ pronouns, educationLevel, drinking, smoking, workout, kids });
      // PATCH: PUT /profiles/me requires name, dob and gender together, so a
      // bio-only write has to go through the partial endpoint.
      await patchProfile.mutateAsync({ bio: bio.trim() });
      router.push('/(onboarding)/prompts');
    } catch (err) {
      setError(toApiError(err).message);
    }
  }

  return (
    <OnboardingStep
      step={7}
      title="A bit about your life"
      subtitle="All optional — these become the chips on your profile"
      canContinue
      loading={save.isPending || patchProfile.isPending}
      onContinue={onContinue}
      error={error}
    >
      <View className="gap-6">
        {/* Bio lives here rather than on the name step: splitting onboarding into
            one question per screen left it with nowhere to be edited, and it is
            the same kind of optional colour as the chips below. */}
        <Group title="About you">
          <TextInput
            value={bio}
            onChangeText={setBio}
            placeholder="A line or two about you"
            placeholderTextColor={sampled.border}
            multiline
            maxLength={500}
            className="min-h-20 rounded-md border border-ink-300 px-5 py-3 font-sans text-sm text-ink-900"
            style={{ textAlignVertical: 'top' }}
          />
        </Group>

        <Group title="Pronouns">
          <Chips
            options={PRONOUNS.map((p) => ({ value: p, label: p }))}
            value={pronouns}
            onChange={setPronouns}
          />
        </Group>

        <Group title="Education">
          <Chips options={EDUCATION} value={educationLevel} onChange={setEducationLevel} />
        </Group>

        <Group title="Drinking">
          <Chips options={DRINKING} value={drinking} onChange={setDrinking} />
        </Group>

        <Group title="Smoking">
          <Chips options={SMOKING} value={smoking} onChange={setSmoking} />
        </Group>

        <Group title="Working out">
          <Chips options={WORKOUT} value={workout} onChange={setWorkout} />
        </Group>

        <Group title="Children">
          <Chips options={KIDS} value={kids} onChange={setKids} />
        </Group>
      </View>
    </OnboardingStep>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View className="gap-2">
      <Txt variant="label">{title}</Txt>
      {children}
    </View>
  );
}

/** Single-select chips where tapping the active one clears it back to unanswered. */
function Chips<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T | null;
  onChange: (next: T | null) => void;
}) {
  return (
    <View className="flex-row flex-wrap gap-2">
      {options.map((o) => {
        const active = value === o.value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="radio"
            accessibilityState={{ selected: active }}
            onPress={() => onChange(active ? null : o.value)}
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
