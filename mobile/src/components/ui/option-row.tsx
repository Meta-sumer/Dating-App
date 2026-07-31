import { Pressable, Text } from 'react-native';

export interface OptionRowProps {
  label: string;
  selected: boolean;
  onPress: () => void;
  /** `radio` for pick-one lists, `checkbox` for multi-select. */
  role?: 'radio' | 'checkbox';
}

/**
 * Full-width selectable row used by every onboarding question (Figma 1052:3560).
 *
 * The design only draws the unselected state, so the selected treatment is taken
 * from the one active state the system does define — the Terra pill (1052:4772),
 * which fills with #0F0F15 and flips its label to #FDFDFD.
 */
export function OptionRow({ label, selected, onPress, role = 'radio' }: OptionRowProps) {
  return (
    <Pressable
      accessibilityRole={role}
      accessibilityState={role === 'radio' ? { selected } : { checked: selected }}
      onPress={onPress}
      className={`w-full items-center justify-center rounded-md border px-5 py-3 ${
        selected ? 'border-primary-600 bg-primary-600' : 'border-ink-300 bg-transparent'
      }`}
    >
      <Text className={`font-sans text-sm ${selected ? 'text-ink-50' : 'text-ink-500'}`}>
        {label}
      </Text>
    </Pressable>
  );
}
