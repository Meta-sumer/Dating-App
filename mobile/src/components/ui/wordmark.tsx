import { Text } from 'react-native';

/**
 * The NÉHO wordmark. Poppins SemiBold, sized 30 on the auth screens (Figma
 * 1052:3057) and 20 in the app header (1052:4767) — those are the only two sizes
 * the design uses, so the component exposes exactly those.
 */
export function Wordmark({ size = 'lg' }: { size?: 'lg' | 'sm' }) {
  return (
    <Text
      accessibilityRole="header"
      className={`font-body-semibold text-ink-900 ${size === 'lg' ? 'text-3xl' : 'text-xl'}`}
    >
      NÉHO
    </Text>
  );
}
