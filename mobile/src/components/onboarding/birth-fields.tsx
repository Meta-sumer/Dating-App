import { Calendar, Check, Clock, MapPin } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';

import { Txt } from '@/components/ui/text';
import { formatDate, formatTime } from '@/features/onboarding/birth-input';
import { sampled } from '@/theme/tokens';

export interface BirthFieldsProps {
  /** `DDMMYYYY`, digits only. */
  dateDigits: string;
  onDateChange: (digits: string) => void;
  /** `HHMM`, digits only. */
  timeDigits: string;
  onTimeChange: (digits: string) => void;
  timeUnknown: boolean;
  onTimeUnknownChange: (value: boolean) => void;
  place: string;
  onPlaceChange: (value: string) => void;
}

/**
 * Date of birth, time of birth (with an "I don't know" escape) and birth place.
 *
 * The inputs take raw digits and format on the way out rather than fighting a
 * masked field: typing stays predictable, and the caller gets something it can
 * hand straight to `toIso` / `toMinutes`.
 */
export function BirthFields({
  dateDigits,
  onDateChange,
  timeDigits,
  onTimeChange,
  timeUnknown,
  onTimeUnknownChange,
  place,
  onPlaceChange,
}: BirthFieldsProps) {
  const [dateFocused, setDateFocused] = useState(false);
  const [timeFocused, setTimeFocused] = useState(false);
  const [placeFocused, setPlaceFocused] = useState(false);

  return (
    <View className="w-full gap-3">
      <Row focused={dateFocused} Icon={Calendar}>
        <TextInput
          value={formatDate(dateDigits)}
          onChangeText={(v) => onDateChange(v.replace(/\D/g, '').slice(0, 8))}
          onFocus={() => setDateFocused(true)}
          onBlur={() => setDateFocused(false)}
          placeholder="Date of birth"
          placeholderTextColor={sampled.textMuted}
          keyboardType="number-pad"
          className="flex-1 font-sans text-sm text-ink-900"
        />
      </Row>

      <Row focused={timeFocused} Icon={Clock}>
        <TextInput
          value={formatTime(timeDigits)}
          onChangeText={(v) => onTimeChange(v.replace(/\D/g, '').slice(0, 4))}
          onFocus={() => setTimeFocused(true)}
          onBlur={() => setTimeFocused(false)}
          editable={!timeUnknown}
          placeholder="Time of birth"
          placeholderTextColor={sampled.textMuted}
          keyboardType="number-pad"
          className={`flex-1 font-sans text-sm text-ink-900 ${timeUnknown ? 'opacity-40' : ''}`}
        />
      </Row>

      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: timeUnknown }}
        onPress={() => onTimeUnknownChange(!timeUnknown)}
        className="flex-row items-center gap-2 py-1"
      >
        <View
          className={`h-5 w-5 items-center justify-center rounded border ${
            timeUnknown ? 'border-primary-600 bg-primary-600' : 'border-ink-300'
          }`}
        >
          {timeUnknown ? <Check size={13} color={sampled.canvas} /> : null}
        </View>
        <Txt variant="caption">I don&apos;t know the exact time</Txt>
      </Pressable>

      <Row focused={placeFocused} Icon={MapPin}>
        <TextInput
          value={place}
          onChangeText={onPlaceChange}
          onFocus={() => setPlaceFocused(true)}
          onBlur={() => setPlaceFocused(false)}
          placeholder="Birth location"
          placeholderTextColor={sampled.textMuted}
          maxLength={120}
          className="flex-1 font-sans text-sm text-ink-900"
        />
      </Row>
    </View>
  );
}

function Row({
  focused,
  Icon,
  children,
}: {
  focused: boolean;
  Icon: typeof Calendar;
  children: React.ReactNode;
}) {
  return (
    <View
      className={`w-full flex-row items-center gap-3 rounded-md border px-4 py-3.5 ${
        focused ? 'border-primary-600' : 'border-ink-300'
      }`}
    >
      <Icon size={16} color={sampled.textMuted} />
      {children}
    </View>
  );
}
