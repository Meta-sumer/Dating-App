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
  // In COSMIC the canvas is dark, so the pills invert with it: the active pill
  // becomes light-on-dark, which is the same contrast relationship as TERRA's
  // dark-on-light rather than a second visual language.
  const cosmic = mode === 'COSMIC';

  return (
    <View className="flex-row items-center justify-center gap-2">
      <Pill
        label="Terra"
        active={mode === 'TERRA'}
        cosmic={cosmic}
        onPress={() => onChange('TERRA')}
      />
      <Pill
        label="Cosmic"
        active={mode === 'COSMIC'}
        cosmic={cosmic}
        locked={!cosmicUnlocked}
        onPress={() => (cosmicUnlocked ? onChange('COSMIC') : onLockedPress())}
      />
    </View>
  );
}

function Pill({
  label,
  active,
  cosmic,
  locked = false,
  onPress,
}: {
  label: string;
  active: boolean;
  cosmic: boolean;
  locked?: boolean;
  onPress: () => void;
}) {
  const fill = cosmic
    ? active
      ? 'bg-cosmic-textPrimary'
      : 'bg-cosmic-raised'
    : active
      ? 'bg-primary-600'
      : 'bg-ink-300/10';
  const ink = cosmic
    ? active
      ? 'text-cosmic-canvas'
      : 'text-cosmic-textMuted'
    : active
      ? 'text-ink-50'
      : 'text-ink-500';

  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      onPress={onPress}
      className={`items-center justify-center rounded-full px-3.5 py-2 ${fill}`}
    >
      <Text className={`font-body-medium text-xs ${ink}`}>{locked ? `${label} ✦` : label}</Text>
    </Pressable>
  );
}
