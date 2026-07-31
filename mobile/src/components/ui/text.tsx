import { Text as RNText, type TextProps } from 'react-native';

type Variant = 'display' | 'title' | 'heading' | 'body' | 'label' | 'caption';

/**
 * NÉHO pairs Unbounded for display/headings with Poppins for everything else
 * (Figma 1052:3036 / 1052:3037). Weight is carried by the family, not by a
 * fontWeight utility — React Native has no synthetic weights.
 */
const variants: Record<Variant, string> = {
  display: 'text-3xl font-body-semibold text-ink-900', // wordmark  (1052:3057)
  title: 'text-xl font-display text-ink-900', // screen title  (1052:3036)
  heading: 'text-lg font-display text-ink-900',
  body: 'text-sm font-sans text-ink-500', // supporting copy (1052:3037)
  label: 'text-sm font-body-medium text-ink-900',
  caption: 'text-xs font-sans text-ink-500', // (1052:3058)
};

export interface TxtProps extends TextProps {
  variant?: Variant;
  className?: string;
}

/**
 * Named Txt rather than Text so it never shadows react-native's Text in a file
 * that legitimately needs both.
 */
export function Txt({ variant = 'body', className, ...rest }: TxtProps) {
  return <RNText className={`${variants[variant]} ${className ?? ''}`} {...rest} />;
}
