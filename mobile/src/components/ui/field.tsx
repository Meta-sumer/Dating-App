import { useState } from 'react';
import { TextInput, View, type TextInputProps } from 'react-native';

import { sampled } from '@/theme/tokens';
import { Txt } from './text';

export interface FieldProps extends TextInputProps {
  label?: string;
  error?: string;
  hint?: string;
  className?: string;
}

/**
 * Text input matching the NÉHO field (Figma 1052:3320): 10px radius, 20/13 padding,
 * and a border that darkens on focus rather than picking up a brand colour — the
 * system has no chromatic hue to focus with.
 */
export function Field({ label, error, hint, className, onFocus, onBlur, ...rest }: FieldProps) {
  const [focused, setFocused] = useState(false);

  const border = error ? 'border-danger' : focused ? 'border-ink-500' : 'border-ink-300';

  return (
    <View className={`gap-2 ${className ?? ''}`}>
      {label ? <Txt variant="label">{label}</Txt> : null}

      <TextInput
        placeholderTextColor={sampled.border}
        onFocus={(e) => {
          setFocused(true);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          onBlur?.(e);
        }}
        className={`rounded-md border px-5 py-3 font-sans text-sm text-ink-900 ${border}`}
        {...rest}
      />

      {error ? (
        <Txt variant="caption" className="text-danger">
          {error}
        </Txt>
      ) : hint ? (
        <Txt variant="caption">{hint}</Txt>
      ) : null}
    </View>
  );
}
