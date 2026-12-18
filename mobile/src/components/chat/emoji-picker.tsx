import { Modal, Pressable, Text, View } from 'react-native';

/**
 * A small fixed set rather than a full emoji keyboard.
 *
 * Android gives no API to open the system emoji keyboard directly, and a
 * complete picker means shipping and searching the whole Unicode table. These
 * are the ones a first message actually uses.
 */
const EMOJI = [
  '😊', '😂', '🥰', '😍', '😉', '😅', '🙃', '😌',
  '👋', '🙌', '👍', '🙏', '💪', '✨', '🔥', '⭐',
  '❤️', '💛', '💚', '💙', '💜', '🖤', '💫', '🌙',
  '☕', '🍕', '🎶', '🎧', '📚', '🌿', '🏔️', '🌊',
];

export function EmojiPicker({
  visible,
  onPick,
  onClose,
}: {
  visible: boolean;
  onPick: (emoji: string) => void;
  onClose: () => void;
}) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Dismiss"
        onPress={onClose}
        className="flex-1 justify-end bg-primary-900/30"
      >
        <Pressable
          onPress={(e) => e.stopPropagation()}
          className="rounded-t-[24px] bg-ink-50 px-4 pb-8 pt-4"
        >
          <View className="flex-row flex-wrap">
            {EMOJI.map((emoji) => (
              <Pressable
                key={emoji}
                accessibilityRole="button"
                accessibilityLabel={emoji}
                // Stays open so several can be added in a row.
                onPress={() => onPick(emoji)}
                className="w-1/8 items-center py-2.5"
                style={{ width: `${100 / 8}%` }}
              >
                <Text className="text-2xl">{emoji}</Text>
              </Pressable>
            ))}
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
