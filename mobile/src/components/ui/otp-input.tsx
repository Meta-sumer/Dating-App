import { useRef, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

export interface OtpInputProps {
  value: string;
  onChangeText: (next: string) => void;
  /**
   * Number of boxes. The Figma frames draw four (1052:3420), but the server issues
   * six-digit codes (`randomOtp()` / the `^\d{6}$` rule in auth.schema.ts), so the
   * caller decides and the component just renders that many.
   */
  length?: number;
  invalid?: boolean;
  autoFocus?: boolean;
}

/**
 * Segmented code entry. A single hidden TextInput owns the value and the boxes are
 * presentational — that keeps paste, autofill and the OS SMS suggestion working,
 * which per-box inputs famously break.
 */
export function OtpInput({
  value,
  onChangeText,
  length = 6,
  invalid = false,
  autoFocus = true,
}: OtpInputProps) {
  const inputRef = useRef<TextInput>(null);
  const [focused, setFocused] = useState(false);

  const digits = value.slice(0, length).split('');
  // The caret sits on the first empty box, or on the last one when full.
  const caretIndex = Math.min(digits.length, length - 1);

  return (
    <Pressable onPress={() => inputRef.current?.focus()}>
      <View className="flex-row items-center gap-2">
        {Array.from({ length }, (_, i) => {
          const isCaret = focused && i === caretIndex;
          const border = invalid ? 'border-danger' : isCaret ? 'border-ink-500' : 'border-ink-300';

          return (
            <View
              key={i}
              className={`h-12 w-12 items-center justify-center rounded-md border ${border}`}
            >
              <Text className="font-sans text-base text-ink-900">{digits[i] ?? ''}</Text>
            </View>
          );
        })}
      </View>

      <TextInput
        ref={inputRef}
        value={value}
        onChangeText={(next) => onChangeText(next.replace(/\D/g, '').slice(0, length))}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        autoFocus={autoFocus}
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoComplete="sms-otp"
        maxLength={length}
        caretHidden
        // Positioned off-screen rather than `display: none` — a hidden input cannot
        // hold focus on Android, which would dismiss the keyboard as it opened.
        className="absolute h-px w-px opacity-0"
      />
    </Pressable>
  );
}
