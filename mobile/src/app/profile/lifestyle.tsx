import { useRouter } from 'expo-router';
import {
  Baby,
  Briefcase,
  ChevronLeft,
  Church,
  Dumbbell,
  GraduationCap,
  HeartHandshake,
  MapPin,
  PawPrint,
  Pencil,
  Ruler,
  Salad,
  Sparkles,
  Target,
  Wine,
} from 'lucide-react-native';
import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ValuePicker } from '@/components/profile/value-picker';
import { Txt } from '@/components/ui/text';
import {
  DIET,
  DRINKING,
  EDUCATION,
  HAS_CHILDREN,
  KIDS,
  PETS,
  RELATIONSHIP_INTENTS,
  RELIGIONS,
  SEXUALITIES,
  SMOKING,
  WORKOUT,
} from '@/features/profile/labels';
import { useMyProfile, useSaveLifestyle } from '@/features/profile/hooks';
import { sampled } from '@/theme/tokens';
import type {
  Diet,
  EducationLevel,
  Frequency,
  HasChildren,
  KidsPreference,
  Pets,
  RelationshipIntent,
  Religion,
  Sexuality,
} from '@/types/api';

/** Which field's picker is open. */
type Field =
  | null
  | 'smoking'
  | 'drinking'
  | 'workout'
  | 'diet'
  | 'kids'
  | 'hasChildren'
  | 'pets'
  | 'religion'
  | 'sexuality'
  | 'intent'
  | 'education';

const NOT_SET = 'Not set';

function labelOf<T extends string>(value: T | null, options: { value: T; label: string }[]) {
  if (value === null) return NOT_SET;
  return options.find((o) => o.value === value)?.label ?? NOT_SET;
}

/**
 * The design's Lifestyle screen: one row per fact, each opening a single-question
 * picker.
 *
 * Pets, religion and sexuality all offer an explicit "prefer not to say", so
 * answering is never the price of moving on.
 *
 * Height, Work and Location are read-only here and point at the screens that own
 * them: they are free text and a place lookup, not a list of choices, so a
 * ValuePicker cannot edit them.
 */
export default function LifestyleScreen() {
  const router = useRouter();
  const { data: profile, isLoading } = useMyProfile();
  const save = useSaveLifestyle();

  const [field, setField] = useState<Field>(null);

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
          Lifestyle
        </Txt>
      </View>

      <ScrollView contentContainerClassName="pb-10" showsVerticalScrollIndicator={false}>
        <Row
          Icon={Sparkles}
          label="Smoking"
          value={labelOf(profile?.smoking ?? null, SMOKING)}
          onPress={() => setField('smoking')}
        />
        <Row
          Icon={Wine}
          label="Drinking"
          value={labelOf(profile?.drinking ?? null, DRINKING)}
          onPress={() => setField('drinking')}
        />
        <Row
          Icon={Dumbbell}
          label="Exercise"
          value={labelOf(profile?.workout ?? null, WORKOUT)}
          onPress={() => setField('workout')}
        />
        <Row
          Icon={Ruler}
          label="Height"
          value={profile?.heightCm ? `${profile.heightCm} cm` : NOT_SET}
          onPress={() => router.push('/(onboarding)/lifestyle')}
        />
        <Row
          Icon={Salad}
          label="Diet"
          value={labelOf(profile?.diet ?? null, DIET)}
          onPress={() => setField('diet')}
        />
        <Row
          Icon={GraduationCap}
          label="Education"
          value={labelOf(profile?.educationLevel ?? null, EDUCATION)}
          onPress={() => setField('education')}
        />
        <Row
          Icon={Briefcase}
          label="Work"
          value={profile?.jobTitle ?? NOT_SET}
          onPress={() => router.push('/(onboarding)/lifestyle')}
        />
        <Row
          Icon={MapPin}
          label="Location"
          value={profile?.city ?? NOT_SET}
          onPress={() => router.push('/(onboarding)/location')}
        />
        <Row
          Icon={Target}
          label="Relationship Intention"
          value={labelOf(profile?.relationshipIntent ?? null, RELATIONSHIP_INTENTS)}
          onPress={() => setField('intent')}
        />
        <Row
          Icon={Baby}
          label="Children"
          value={labelOf(profile?.hasChildren ?? null, HAS_CHILDREN)}
          onPress={() => setField('hasChildren')}
        />
        <Row
          Icon={Baby}
          label="Want children"
          value={labelOf(profile?.kids ?? null, KIDS)}
          onPress={() => setField('kids')}
        />
        <Row
          Icon={PawPrint}
          label="Pets"
          value={labelOf(profile?.pets ?? null, PETS)}
          onPress={() => setField('pets')}
        />
        <Row
          Icon={Church}
          label="Religion"
          value={labelOf(profile?.religion ?? null, RELIGIONS)}
          onPress={() => setField('religion')}
        />
        <Row
          Icon={HeartHandshake}
          label="Sexuality"
          value={labelOf(profile?.sexuality ?? null, SEXUALITIES)}
          onPress={() => setField('sexuality')}
          last
        />
      </ScrollView>

      <ValuePicker<Frequency>
        visible={field === 'smoking'}
        question="Do you smoke?"
        options={SMOKING}
        selected={profile?.smoking ?? null}
        onSelect={(v) => save.mutate({ smoking: v })}
        onClose={() => setField(null)}
      />

      <ValuePicker<Frequency>
        visible={field === 'drinking'}
        question="Do you drink?"
        options={DRINKING}
        selected={profile?.drinking ?? null}
        onSelect={(v) => save.mutate({ drinking: v })}
        onClose={() => setField(null)}
      />

      <ValuePicker<Frequency>
        visible={field === 'workout'}
        question="How often do you work out?"
        options={WORKOUT}
        selected={profile?.workout ?? null}
        onSelect={(v) => save.mutate({ workout: v })}
        onClose={() => setField(null)}
      />

      <ValuePicker<Diet>
        visible={field === 'diet'}
        question="How do you eat?"
        options={DIET}
        selected={profile?.diet ?? null}
        onSelect={(v) => save.mutate({ diet: v })}
        onClose={() => setField(null)}
      />

      <ValuePicker<EducationLevel>
        visible={field === 'education'}
        question="How far did you study?"
        options={EDUCATION}
        selected={profile?.educationLevel ?? null}
        onSelect={(v) => save.mutate({ educationLevel: v })}
        onClose={() => setField(null)}
      />

      <ValuePicker<RelationshipIntent>
        visible={field === 'intent'}
        question="What are you looking for?"
        options={RELATIONSHIP_INTENTS}
        selected={profile?.relationshipIntent ?? null}
        onSelect={(v) => save.mutate({ relationshipIntent: v })}
        onClose={() => setField(null)}
      />

      <ValuePicker<KidsPreference>
        visible={field === 'kids'}
        question="Do you want children?"
        options={KIDS}
        selected={profile?.kids ?? null}
        onSelect={(v) => save.mutate({ kids: v })}
        onClose={() => setField(null)}
      />

      <ValuePicker<HasChildren>
        visible={field === 'hasChildren'}
        question="Do you have children?"
        options={HAS_CHILDREN}
        selected={profile?.hasChildren ?? null}
        onSelect={(v) => save.mutate({ hasChildren: v })}
        onClose={() => setField(null)}
      />

      <ValuePicker<Pets>
        visible={field === 'pets'}
        question="Do you have pets?"
        options={PETS}
        selected={profile?.pets ?? null}
        onSelect={(v) => save.mutate({ pets: v })}
        onClose={() => setField(null)}
      />

      <ValuePicker<Religion>
        visible={field === 'religion'}
        question="Do you follow a religion?"
        options={RELIGIONS}
        selected={profile?.religion ?? null}
        onSelect={(v) => save.mutate({ religion: v })}
        onClose={() => setField(null)}
      />

      <ValuePicker<Sexuality>
        visible={field === 'sexuality'}
        question="What's your sexuality?"
        options={SEXUALITIES}
        selected={profile?.sexuality ?? null}
        onSelect={(v) => save.mutate({ sexuality: v })}
        onClose={() => setField(null)}
      />
    </SafeAreaView>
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
      className={`flex-row items-center gap-3 px-5 py-3.5 active:bg-ink-100 ${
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
