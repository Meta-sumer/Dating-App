import { X } from 'lucide-react-native';
import { Modal, Pressable, Text, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { sampled } from '@/theme/tokens';

export interface ConfirmDialogProps {
  visible: boolean;
  title: string;
  body?: string;
  /** Label of the destructive action, e.g. "Delete" / "Yes, Block". */
  confirmLabel: string;
  cancelLabel?: string;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * The centred confirm card the design uses for Delete chat and Block: title,
 * one line of consequence, then Cancel beside a red action.
 *
 * Both dismiss affordances — the ✕ and the scrim — route through `onCancel`, so
 * there is no way to leave the dialog without an explicit decision being
 * recorded as "no".
 */
export function ConfirmDialog({
  visible,
  title,
  body,
  confirmLabel,
  cancelLabel = 'Cancel',
  loading = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Dismiss"
        onPress={onCancel}
        className="flex-1 justify-center bg-primary-900/40 px-6"
      >
        {/* Swallows taps so pressing inside the card does not dismiss it. */}
        <Pressable
          onPress={(e) => e.stopPropagation()}
          className="rounded-[20px] bg-ink-50 px-5 pb-5 pt-4"
        >
          <View className="flex-row items-start justify-between gap-4">
            <Text className="flex-1 font-body-semibold text-lg text-ink-900">{title}</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close"
              onPress={onCancel}
              hitSlop={8}
            >
              <X size={20} color={sampled.textMuted} />
            </Pressable>
          </View>

          {body ? <Text className="mt-2 font-sans text-sm text-ink-500">{body}</Text> : null}

          <View className="mt-5 flex-row gap-3">
            <Button
              title={cancelLabel}
              variant="secondary"
              onPress={onCancel}
              disabled={loading}
              className="flex-1"
              fullWidth={false}
            />
            <Button
              title={confirmLabel}
              variant="danger"
              loading={loading}
              onPress={onConfirm}
              className="flex-1"
              fullWidth={false}
            />
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
