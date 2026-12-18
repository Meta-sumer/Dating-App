import { CheckCircle2, X } from 'lucide-react-native';
import { Modal, Pressable, Text, View } from 'react-native';

import { sampled } from '@/theme/tokens';

export interface OptionSheetProps<T extends string> {
  visible: boolean;
  title: string;
  /** The design repeats this line on every lifestyle sheet. */
  subtitle?: string;
  options: { value: T; label: string }[];
  /** `null` is the "No Preference" row — the API models that as an empty array. */
  selected: T | null;
  onSelect: (value: T | null) => void;
  onClose: () => void;
}

/**
 * A lifestyle filter sheet (design: Smoking / Drinking / Diet): "No Preference"
 * followed by the concrete choices, as radios.
 *
 * Radios, not checkboxes, because that is what the design shows — and it is why
 * `selected` is a single value rather than the array the API stores. The caller
 * converts: `null` -> `[]`, one value -> `[value]`. The endpoint still accepts
 * several, so widening this back to multi-select later costs nothing.
 *
 * Choosing a row closes the sheet: with a single-select list there is nothing
 * left to decide, so a confirm button would only add a tap.
 */
export function OptionSheet<T extends string>({
  visible,
  title,
  subtitle = 'Choose what feels comfortable for you.',
  options,
  selected,
  onSelect,
  onClose,
}: OptionSheetProps<T>) {
  const rows: { value: T | null; label: string }[] = [
    { value: null, label: 'No Preference' },
    ...options,
  ];

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Dismiss"
        onPress={onClose}
        className="flex-1 justify-end bg-primary-900/40"
      >
        <Pressable
          onPress={(e) => e.stopPropagation()}
          className="rounded-t-[24px] bg-ink-50 px-5 pb-8 pt-5"
        >
          <View className="flex-row items-center justify-between">
            <Text className="font-body-semibold text-lg text-ink-900">{title}</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close"
              onPress={onClose}
              hitSlop={8}
            >
              <X size={20} color={sampled.textPrimary} />
            </Pressable>
          </View>

          <Text className="mt-1.5 font-sans text-sm text-ink-500">{subtitle}</Text>

          <View className="mt-3">
            {rows.map((row) => {
              const active = row.value === selected;
              return (
                <Pressable
                  key={row.value ?? '__none__'}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: active }}
                  onPress={() => {
                    onSelect(row.value);
                    onClose();
                  }}
                  className="flex-row items-center gap-3 py-3 active:opacity-60"
                >
                  {/* Filled tick when chosen, empty ring otherwise — the design
                      marks the selection with a check, not a dot. */}
                  {active ? (
                    <CheckCircle2 size={20} color={sampled.textPrimary} fill={sampled.textPrimary} stroke={sampled.canvas} />
                  ) : (
                    <View className="h-5 w-5 rounded-full border border-ink-300" />
                  )}
                  <Text className="font-sans text-sm text-ink-900">{row.label}</Text>
                </Pressable>
              );
            })}
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
