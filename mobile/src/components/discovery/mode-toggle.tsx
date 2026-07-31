import { Pressable, Text, View } from 'react-native';

import type { DiscoveryMode } from '@/types/api';

export interface ModeToggleProps {
  mode: DiscoveryMode;
  onChange: (next: DiscoveryMode) => void;
  /** COSMIC is a paid lens; when false, tapping it routes to the paywall. */
  cosmicUnlocked: boolean;
  onLockedPress: () => void;
}

/**
 * Terra / Cosmic lens switch (Figma 1052:4771). The active pill fills with the
 * action colour; the inactive one is a 10%-opacity wash of the border grey.
 */
export function ModeToggle({ mode, onChange, cosmicUnlocked, onLockedPress }: ModeToggleProps) {
  return (
    <View className="flex-row items-center gap-2">
      <Pill label="Terra" active={mode === 'TERRA'} onPress={() => onChange('TERRA')} />
      <Pill
        label="Cosmic"
        active={mode === 'COSMIC'}
        locked={!cosmicUnlocked}
        onPress={() => (cosmicUnlocked ? onChange('COSMIC') : onLockedPress())}
      />
    </View>
  );
}

function Pill({
  label,
  active,
  locked = false,
  onPress,
}: {
  label: string;
  active: boolean;
  locked?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      onPress={onPress}
      className={`items-center justify-center rounded-full px-3.5 py-2 ${
        active ? 'bg-primary-600' : 'bg-ink-300/10'
      }`}
    >
      <Text className={`font-body-medium text-xs ${active ? 'text-ink-50' : 'text-ink-500'}`}>
        {locked ? `${label} ✦` : label}
      </Text>
    </Pressable>
  );
}
