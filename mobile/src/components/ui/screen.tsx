import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';

export interface ScreenProps {
  children: React.ReactNode;
  /** Wraps content in a ScrollView — turn off for full-bleed screens like the deck. */
  scroll?: boolean;
  className?: string;
  contentClassName?: string;
  edges?: readonly Edge[];
  /**
   * COSMIC discovery inverts the canvas. It is a prop rather than a global
   * colour scheme because only the cosmic surfaces go dark — the rest of the
   * app stays on the off-white canvas even while cosmic mode is selected.
   */
  tone?: 'light' | 'cosmic';
}

export function Screen({
  children,
  scroll = false,
  className,
  contentClassName,
  edges = ['top', 'bottom'],
  tone = 'light',
}: ScreenProps) {
  const body = scroll ? (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      contentContainerClassName={`grow px-5 pb-8 ${contentClassName ?? ''}`}
      showsVerticalScrollIndicator={false}
    >
      {children}
    </ScrollView>
  ) : (
    <View className={`flex-1 ${contentClassName ?? ''}`}>{children}</View>
  );

  return (
    // NÉHO's canvas is #FDFDFD (ink-50), not pure white — the difference is what
    // makes the white cards and pills read as raised against it.
    <SafeAreaView
      edges={edges}
      className={`flex-1 ${tone === 'cosmic' ? 'bg-cosmic-canvas' : 'bg-ink-50'} ${className ?? ''}`}
    >
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        // Android already resizes the window; adding padding double-counts it.
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {body}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
