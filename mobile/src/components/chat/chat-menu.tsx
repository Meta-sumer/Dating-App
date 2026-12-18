import {
  Ban,
  Bell,
  BellOff,
  CircleAlert,
  Search,
  Trash2,
  UserRound,
} from 'lucide-react-native';
import { Modal, Pressable, Text, View } from 'react-native';

import { sampled } from '@/theme/tokens';

export interface ChatMenuProps {
  visible: boolean;
  muted: boolean;
  onClose: () => void;
  onSeeProfile: () => void;
  onToggleMute: () => void;
  onFindInChat: () => void;
  onReport: () => void;
  onDelete: () => void;
  onBlock: () => void;
}

/**
 * The header kebab menu (design: See profile / Mute notifications / Find in chat
 * — rule — Report user / Delete chat / Block).
 *
 * Rendered in a Modal rather than an absolutely-positioned View so it sits above
 * the message list and the keyboard, and so a tap anywhere outside closes it.
 * Every item closes the menu before acting: the destructive ones open their own
 * dialog, and two overlapping modals do not animate cleanly on Android.
 */
export function ChatMenu({
  visible,
  muted,
  onClose,
  onSeeProfile,
  onToggleMute,
  onFindInChat,
  onReport,
  onDelete,
  onBlock,
}: ChatMenuProps) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Dismiss menu"
        onPress={onClose}
        className="flex-1 bg-primary-900/10"
      >
        <Pressable
          onPress={(e) => e.stopPropagation()}
          className="absolute right-4 top-24 w-[220px] rounded-2xl bg-ink-50 py-2 shadow-lg"
          style={{ elevation: 8 }}
        >
          <Item Icon={UserRound} label="See profile" onPress={onSeeProfile} />
          <Item
            Icon={muted ? Bell : BellOff}
            label={muted ? 'Unmute notifications' : 'Mute notifications'}
            onPress={onToggleMute}
          />
          <Item Icon={Search} label="Find in chat" onPress={onFindInChat} />

          <View className="my-1.5 h-px bg-ink-200" />

          <Item Icon={CircleAlert} label="Report user" onPress={onReport} />
          <Item Icon={Trash2} label="Delete chat" onPress={onDelete} danger />
          <Item Icon={Ban} label="Block" onPress={onBlock} danger />
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function Item({
  Icon,
  label,
  onPress,
  danger = false,
}: {
  Icon: typeof UserRound;
  label: string;
  onPress: () => void;
  danger?: boolean;
}) {
  const color = danger ? sampled.error : sampled.textPrimary;

  return (
    <Pressable
      accessibilityRole="menuitem"
      onPress={onPress}
      className="flex-row items-center gap-3 px-4 py-3 active:bg-ink-100"
    >
      <Icon size={18} color={color} />
      <Text className={`font-sans text-sm ${danger ? '' : 'text-ink-900'}`} style={danger ? { color } : undefined}>
        {label}
      </Text>
    </Pressable>
  );
}
