import { X } from 'lucide-react-native';
import { Modal, Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { sampled } from '@/theme/tokens';

export interface ValuePickerProps<T extends string> {
  visible: boolean;
  /** Asked as a question, the way the design phrases it: "Do you drink?" */
  question: string;
  options: { value: T; label: string }[];
  selected: T | null;
  /** `null` clears the field — every one of these is optional on the profile. */
  onSelect: (value: T | null) => void;
  onClose: () => void;
}

/**
 * Full-screen single-value picker for one profile field (design: "Do you
 * drink?"). A screen rather than a sheet because that is how the design frames
 * it — one question, nothing else competing for attention.
 *
 * Picking closes the picker: with a single choice there is nothing left to
 * confirm, so a save button would only add a tap.
 */
export function ValuePicker<T extends string>({
  visible,
  question,
  options,
  selected,
  onSelect,
  onClose,
}: ValuePickerProps<T>) {
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView edges={['top', 'bottom']} className="flex-1 bg-ink-50">
        <View className="flex-row justify-end px-5 pt-2">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close"
            onPress={onClose}
            hitSlop={10}
          >
            <X size={22} color={sampled.textPrimary} />
          </Pressable>
        </View>

        <Text className="px-5 pb-8 pt-6 text-center font-display text-2xl text-ink-900">
          {question}
        </Text>

        <View className="gap-3 px-5">
          {options.map((o) => {
            const active = o.value === selected;
            return (
              <Pressable
                key={o.value}
                accessibilityRole="radio"
                accessibilityState={{ selected: active }}
                onPress={() => {
                  // Tapping the current value clears it — otherwise an optional
                  // field could never be emptied once answered.
                  onSelect(active ? null : o.value);
                  onClose();
                }}
                className={`rounded-2xl border px-4 py-4 ${
                  active ? 'border-primary-600 bg-ink-100' : 'border-ink-200'
                }`}
              >
                <Text className="font-sans text-sm text-ink-900">{o.label}</Text>
              </Pressable>
            );
          })}
        </View>
      </SafeAreaView>
    </Modal>
  );
}
