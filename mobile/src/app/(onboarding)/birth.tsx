import { useRouter } from 'expo-router';
import { Calendar, Check, Clock, Info, MapPin } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

import { OnboardingStep } from '@/components/onboarding/step';
import { Txt } from '@/components/ui/text';
import { useOnboardingDraft } from '@/features/onboarding/draft';
import {
  useSaveBasics,
  useSaveBirthDetails,
  useSaveIntent,
  useSavePreferences,
} from '@/features/profile/hooks';
import { toApiError } from '@/lib/api';
import { sampled } from '@/theme/tokens';

const MIN_AGE = 18;

/** `HHMM` digits → `HH:MM` for display. */
function formatTime(digits: string): string {
  const h = digits.slice(0, 2);
  const m = digits.slice(2, 4);
  return [h, m].filter(Boolean).join(':');
}

/** `HHMM` → minutes past midnight, or null when incomplete or out of range. */
function toMinutes(digits: string): number | null {
  if (digits.length !== 4) return null;
  const h = Number(digits.slice(0, 2));
  const m = Number(digits.slice(2, 4));
  if (h > 23 || m > 59) return null;
  return h * 60 + m;
}

/** `DDMMYYYY` digits → `DD / MM / YYYY` for display. */
function format(digits: string): string {
  const d = digits.slice(0, 2);
  const m = digits.slice(2, 4);
  const y = digits.slice(4, 8);
  return [d, m, y].filter(Boolean).join(' / ');
}

/** `DDMMYYYY` → the `YYYY-MM-DD` the API expects, or undefined if not a real date. */
function toIso(digits: string): string | undefined {
  if (digits.length !== 8) return undefined;
  const day = Number(digits.slice(0, 2));
  const month = Number(digits.slice(2, 4));
  const year = Number(digits.slice(4, 8));

  const date = new Date(Date.UTC(year, month - 1, day));
  // Rejects 31/02 and friends, which Date would silently roll forward.
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return undefined;
  }

  return `${digits.slice(4, 8)}-${digits.slice(2, 4)}-${digits.slice(0, 2)}`;
}

function ageOn(iso: string): number {
  const dob = new Date(`${iso}T00:00:00.000Z`);
  const now = new Date();
  let age = now.getUTCFullYear() - dob.getUTCFullYear();
  const monthDiff = now.getUTCMonth() - dob.getUTCMonth();
  if (monthDiff < 0 || (monthDiff === 0 && now.getUTCDate() < dob.getUTCDate())) age -= 1;
  return age;
}

export default function BirthScreen() {
  const router = useRouter();
  const { draft, set } = useOnboardingDraft();
  const saveBasics = useSaveBasics();
  const savePreferences = useSavePreferences();
  const saveBirthDetails = useSaveBirthDetails();
  const saveIntent = useSaveIntent();

  const [digits, setDigits] = useState('');
  const [focused, setFocused] = useState(false);
  const [timeDigits, setTimeDigits] = useState('');
  const [timeFocused, setTimeFocused] = useState(false);
  const [timeUnknown, setTimeUnknown] = useState(false);
  const [birthPlace, setBirthPlace] = useState('');
  const [placeFocused, setPlaceFocused] = useState(false);
  const [error, setError] = useState<string>();

  const iso = toIso(digits);
  const complete = digits.length === 8;
  const tooYoung = iso !== undefined && ageOn(iso) < MIN_AGE;
  const invalidDate = complete && iso === undefined;

  const localError = invalidDate
    ? "That date doesn't exist"
    : tooYoung
      ? `You must be at least ${MIN_AGE} to use NÉHO`
      : undefined;

  async function onContinue() {
    if (!iso || !draft.gender) return;
    setError(undefined);

    try {
      // First write that the API will accept — it requires name, dob and gender
      // together, which is why they were collected into the draft rather than saved
      // step by step.
      await saveBasics.mutateAsync({
        displayName: draft.displayName.trim(),
        dateOfBirth: iso,
        gender: draft.gender,
      });
      await savePreferences.mutateAsync({ interestedIn: draft.interestedIn });

      // Both only make sense once the profile row exists, which is why they run
      // after saveBasics rather than being collected into the draft.
      await saveIntent.mutateAsync(draft.intent);
      await saveBirthDetails.mutateAsync({
        birthTimeMinutes: timeUnknown ? null : toMinutes(timeDigits),
        birthPlace: birthPlace.trim() || null,
        // The ascendant moves a whole sign every two hours, so the birth place's
        // UTC offset genuinely matters. The device's offset is the best guess
        // available here — right for anyone born in the country they live in,
        // which is the overwhelming majority — and getTimezoneOffset() is
        // minutes *behind* UTC, so the sign flips.
        birthTzOffsetMinutes: -new Date().getTimezoneOffset(),
      });

      set('dateOfBirth', iso);
      router.push('/(onboarding)/location');
    } catch (err) {
      setError(toApiError(err).message);
    }
  }

  return (
    <OnboardingStep
      step={4}
      title="Your birth details"
      subtitle="Used to understand your compatibility"
      canContinue={complete && !localError}
      loading={saveBasics.isPending || savePreferences.isPending}
      onContinue={onContinue}
      error={error ?? localError}
    >
      <View className="gap-4">
        <Pressable
          className={`w-full flex-row items-center gap-2 rounded-md border px-5 py-3 ${
            localError ? 'border-danger' : focused ? 'border-ink-500' : 'border-ink-300'
          }`}
        >
          <Calendar size={20} color={sampled.textMuted} />
          <TextInput
            value={format(digits)}
            onChangeText={(v) => setDigits(v.replace(/\D/g, '').slice(0, 8))}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            placeholder="Date of birth"
            placeholderTextColor={sampled.border}
            keyboardType="number-pad"
            className="flex-1 font-sans text-sm text-ink-900"
          />
          {digits.length > 0 && digits.length < 8 ? (
            <Text className="font-sans text-xs text-ink-400">DD / MM / YYYY</Text>
          ) : null}
        </Pressable>

        {/* Time and place of birth drive the COSMIC lens (Figma 1052:3735, 1052:3744).
            Both are optional; without a time the reading is date-only, which is
            exactly what the design's alert warns about. */}
        <Pressable
          className={`w-full flex-row items-center gap-2 rounded-md border px-5 py-3 ${
            timeFocused ? 'border-ink-500' : 'border-ink-300'
          } ${timeUnknown ? 'opacity-40' : ''}`}
        >
          <Clock size={20} color={sampled.textMuted} />
          <TextInput
            value={formatTime(timeDigits)}
            editable={!timeUnknown}
            onChangeText={(v) => setTimeDigits(v.replace(/\D/g, '').slice(0, 4))}
            onFocus={() => setTimeFocused(true)}
            onBlur={() => setTimeFocused(false)}
            placeholder="Time of birth (24h)"
            placeholderTextColor={sampled.border}
            keyboardType="number-pad"
            className="flex-1 font-sans text-sm text-ink-900"
          />
        </Pressable>

        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked: timeUnknown }}
          onPress={() => setTimeUnknown((v) => !v)}
          className="flex-row items-center gap-2"
        >
          <View
            className={`h-5 w-5 items-center justify-center rounded-sm border ${
              timeUnknown ? 'border-primary-600 bg-primary-600' : 'border-ink-300'
            }`}
          >
            {timeUnknown ? <Check size={14} color={sampled.canvas} /> : null}
          </View>
          <Txt variant="caption">I don&apos;t know the exact time</Txt>
        </Pressable>

        <Pressable
          className={`w-full flex-row items-center gap-2 rounded-md border px-5 py-3 ${
            placeFocused ? 'border-ink-500' : 'border-ink-300'
          }`}
        >
          <MapPin size={20} color={sampled.textMuted} />
          <TextInput
            value={birthPlace}
            onChangeText={setBirthPlace}
            onFocus={() => setPlaceFocused(true)}
            onBlur={() => setPlaceFocused(false)}
            placeholder="Birth location"
            placeholderTextColor={sampled.border}
            maxLength={120}
            className="flex-1 font-sans text-sm text-ink-900"
          />
        </Pressable>

        {timeUnknown ? (
          <View className="gap-1.5 rounded-xl border border-ink-300/50 bg-ink-50 p-4">
            <Info size={16} color={sampled.textPrimary} />
            <Txt variant="caption">
              Proceeding with estimated data. Without an exact time, your Cosmic mode accuracy is
              limited.
            </Txt>
          </View>
        ) : null}

        <Txt variant="caption">Your birthday is shown as an age, never as a date.</Txt>
      </View>
    </OnboardingStep>
  );
}
