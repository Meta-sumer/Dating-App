import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import { HeightRuler } from '@/components/onboarding/height-ruler';
import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { Txt } from '@/components/ui/text';
import {
  DIET,
  DRINKING,
  EDUCATION,
  HAS_CHILDREN,
  KIDS,
  PETS,
  PRONOUNS,
  RELATIONSHIP_INTENTS,
  RELIGIONS,
  SEXUALITIES,
  SMOKING,
  WORKOUT,
} from '@/features/profile/labels';
import { useMyProfile, usePatchProfile, useSaveLifestyle } from '@/features/profile/hooks';
import { toApiError } from '@/lib/api';
import { sampled } from '@/theme/tokens';
import type {
  Diet,
  EducationLevel,
  Frequency,
  HasChildren,
  Pets,
  KidsPreference,
  RelationshipIntent,
  Religion,
  Sexuality,
} from '@/types/api';

/** Where the ruler starts when the profile has no height yet. */
const DEFAULT_HEIGHT_CM = 170;

type QuestionKey =
  | 'drinking'
  | 'smoking'
  | 'workout'
  | 'jobTitle'
  | 'school'
  | 'height'
  | 'diet'
  | 'hasChildren'
  | 'pets'
  | 'kids'
  | 'religion'
  | 'sexuality'
  | 'education'
  | 'intent'
  | 'pronouns'
  | 'bio';

/**
 * The design's frames first, then the four fields the single-screen version used
 * to collect. Those are kept because no other onboarding screen asks for them —
 * dropping them to match the design exactly would mean a bio, pronouns,
 * education and intent that no new profile ever sets.
 */
const ORDER: QuestionKey[] = [
  'drinking',
  'smoking',
  'workout',
  'jobTitle',
  'school',
  'height',
  'religion',
  'diet',
  'hasChildren',
  'pets',
  'kids',
  'sexuality',
  'education',
  'intent',
  'pronouns',
  'bio',
];

const TITLES: Record<QuestionKey, string> = {
  drinking: 'Do you drink?',
  smoking: 'Do you smoke?',
  workout: 'How active are you?',
  jobTitle: 'What do you do?',
  school: 'What did you study?',
  height: 'How tall are you?',
  diet: "What's your diet like?",
  religion: 'Do you follow a religion?',
  sexuality: "What's your sexuality?",
  hasChildren: 'Do you have children?',
  pets: 'Do you have pets?',
  kids: 'Do you want children?',
  education: 'How far did you study?',
  intent: 'What are you looking for?',
  pronouns: 'What are your pronouns?',
  bio: 'What matters to you?',
};

/**
 * Lifestyle basics, one question per screen.
 *
 * Everything here is optional, so every question carries "Skip for now" and
 * nothing blocks the Continue button. Answers are held locally and written once
 * at the end rather than saved per screen — eight round trips through an
 * optional flow is eight chances to fail on a bad connection, and a half-saved
 * set is worse than none.
 *
 * The design also asks about religion, sexuality, and "do you want children" as
 * its own question. `Profile` has no field for the first two, and `kids` is a
 * single enum that already encodes having and wanting together — so those frames
 * are not built rather than half-wired to something that cannot store them.
 */
export default function LifestyleScreen() {
  const router = useRouter();
  const { data: profile } = useMyProfile();
  const save = useSaveLifestyle();
  const patchProfile = usePatchProfile();

  const [index, setIndex] = useState(0);
  const [drinking, setDrinking] = useState<Frequency | null>(null);
  const [smoking, setSmoking] = useState<Frequency | null>(null);
  const [workout, setWorkout] = useState<Frequency | null>(null);
  const [jobTitle, setJobTitle] = useState('');
  const [school, setSchool] = useState('');
  const [heightCm, setHeightCm] = useState<number | null>(null);
  const [unit, setUnit] = useState<'cm' | 'in'>('cm');
  const [diet, setDiet] = useState<Diet | null>(null);
  const [kids, setKids] = useState<KidsPreference | null>(null);
  const [hasChildren, setHasChildren] = useState<HasChildren | null>(null);
  const [pets, setPets] = useState<Pets | null>(null);
  const [religion, setReligion] = useState<Religion | null>(null);
  const [sexuality, setSexuality] = useState<Sexuality | null>(null);
  const [educationLevel, setEducationLevel] = useState<EducationLevel | null>(null);
  const [relationshipIntent, setRelationshipIntent] = useState<RelationshipIntent | null>(null);
  const [pronouns, setPronouns] = useState<string | null>(null);
  const [bio, setBio] = useState('');
  const [error, setError] = useState<string>();

  useEffect(() => {
    if (!profile) return;
    setDrinking(profile.drinking);
    setSmoking(profile.smoking);
    setWorkout(profile.workout);
    setJobTitle(profile.jobTitle ?? '');
    setSchool(profile.school ?? '');
    setHeightCm(profile.heightCm);
    setDiet(profile.diet);
    setKids(profile.kids);
    setHasChildren(profile.hasChildren);
    setPets(profile.pets);
    setReligion(profile.religion);
    setSexuality(profile.sexuality);
    setEducationLevel(profile.educationLevel);
    setRelationshipIntent(profile.relationshipIntent);
    setPronouns(profile.pronouns);
    setBio(profile.bio ?? '');
  }, [profile]);

  const question = ORDER[index];
  const isLast = index === ORDER.length - 1;

  async function finish() {
    setError(undefined);
    try {
      await save.mutateAsync({
        drinking,
        smoking,
        workout,
        diet,
        kids,
        hasChildren,
        pets,
        religion,
        sexuality,
        educationLevel,
        relationshipIntent,
        pronouns,
      });
      // PATCH: PUT /profiles/me requires name, dob and gender together, so these
      // partial fields have to go through the partial endpoint.
      // `undefined` rather than null: a skipped question should leave the field
      // as it was, and this endpoint's schema treats these as set-or-omit.
      await patchProfile.mutateAsync({
        jobTitle: jobTitle.trim() || undefined,
        school: school.trim() || undefined,
        heightCm: heightCm ?? undefined,
        bio: bio.trim(),
      });
      router.push('/(onboarding)/prompts');
    } catch (err) {
      setError(toApiError(err).message);
    }
  }

  function advance() {
    if (isLast) void finish();
    else setIndex((i) => i + 1);
  }

  return (
    <Screen edges={['bottom']}>
      <ScrollView
        className="flex-1"
        contentContainerClassName="grow items-center px-5 pb-6 pt-10"
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Txt variant="title" className="pb-8 text-center">
          {TITLES[question]}
        </Txt>

        <View className="w-full">
          {question === 'drinking' ? (
            <Options options={DRINKING} value={drinking} onChange={setDrinking} />
          ) : question === 'smoking' ? (
            <Options options={SMOKING} value={smoking} onChange={setSmoking} />
          ) : question === 'workout' ? (
            <Options options={WORKOUT} value={workout} onChange={setWorkout} />
          ) : question === 'diet' ? (
            <Options options={DIET} value={diet} onChange={setDiet} />
          ) : question === 'kids' ? (
            <Options options={KIDS} value={kids} onChange={setKids} />
          ) : question === 'hasChildren' ? (
            <Options options={HAS_CHILDREN} value={hasChildren} onChange={setHasChildren} />
          ) : question === 'pets' ? (
            <Options options={PETS} value={pets} onChange={setPets} />
          ) : question === 'religion' ? (
            <Options options={RELIGIONS} value={religion} onChange={setReligion} />
          ) : question === 'sexuality' ? (
            <Options options={SEXUALITIES} value={sexuality} onChange={setSexuality} />
          ) : question === 'jobTitle' ? (
            <FreeText value={jobTitle} onChange={setJobTitle} placeholder="Your profession" />
          ) : question === 'school' ? (
            <FreeText value={school} onChange={setSchool} placeholder="Your field of study" />
          ) : question === 'education' ? (
            <Options options={EDUCATION} value={educationLevel} onChange={setEducationLevel} />
          ) : question === 'intent' ? (
            <Options
              options={RELATIONSHIP_INTENTS}
              value={relationshipIntent}
              onChange={setRelationshipIntent}
            />
          ) : question === 'pronouns' ? (
            <Options
              options={PRONOUNS.map((p) => ({ value: p, label: p }))}
              value={pronouns}
              onChange={setPronouns}
            />
          ) : question === 'bio' ? (
            <FreeText
              value={bio}
              onChange={setBio}
              placeholder="What you value, in a sentence"
            />
          ) : (
            <HeightRuler
              valueCm={heightCm ?? DEFAULT_HEIGHT_CM}
              onChange={setHeightCm}
              unit={unit}
              onUnitChange={setUnit}
            />
          )}
        </View>

        {error ? (
          <Txt variant="caption" className="pt-4 text-center text-danger">
            {error}
          </Txt>
        ) : null}
      </ScrollView>

      <View className="gap-3 px-5 pb-2">
        <Button
          title="Continue"
          loading={save.isPending || patchProfile.isPending}
          onPress={advance}
        />
        <Button title="Skip for now" variant="secondary" onPress={advance} />
      </View>
    </Screen>
  );
}

/** Full-width single-select rows, as the design draws them. */
function Options<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T | null;
  onChange: (next: T | null) => void;
}) {
  return (
    <View className="gap-3">
      {options.map((option) => {
        const active = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityState={{ selected: active }}
            // Tapping the chosen answer clears it — every one of these is
            // optional, and there is otherwise no way back to unanswered.
            onPress={() => onChange(active ? null : option.value)}
            className={`rounded-md border px-4 py-3.5 ${
              active ? 'border-primary-600 bg-ink-100' : 'border-ink-300'
            }`}
          >
            <Text className="font-sans text-sm text-ink-900">{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function FreeText({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (next: string) => void;
  placeholder: string;
}) {
  return (
    <View className="rounded-md border border-ink-300 px-4 py-3.5">
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={sampled.textMuted}
        maxLength={80}
        className="font-sans text-sm text-ink-900"
      />
    </View>
  );
}
