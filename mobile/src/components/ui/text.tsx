import { Text as RNText, type TextProps } from 'react-native';

type Variant = 'display' | 'title' | 'heading' | 'body' | 'label' | 'caption';

/**
 * NÉHO pairs Unbounded for display/headings with Poppins for everything else
 * (Figma 1052:3036 / 1052:3037). Weight is carried by the family, not by a
 * fontWeight utility — React Native has no synthetic weights.
 *
 * Size and family only: the colour is chosen by `tone` below.
 */
const variants: Record<Variant, string> = {
  display: 'text-3xl font-body-semibold', // wordmark  (1052:3057)
  title: 'text-xl font-display', // screen title  (1052:3036)
  heading: 'text-lg font-display',
  body: 'text-sm font-sans', // supporting copy (1052:3037)
  label: 'text-sm font-body-medium',
  caption: 'text-xs font-sans', // (1052:3058)
};

/**
 * Which variants read as primary text and which as supporting copy. Kept apart
 * from the sizes so each tone only has to name two colours.
 */
const MUTED: Record<Variant, boolean> = {
  display: false,
  title: false,
  heading: false,
  body: true,
  label: false,
  caption: true,
};

const colours = {
  light: { primary: 'text-ink-900', muted: 'text-ink-500' },
  cosmic: { primary: 'text-cosmic-textPrimary', muted: 'text-cosmic-textMuted' },
} as const;

export interface TxtProps extends TextProps {
  variant?: Variant;
  /**
   * Cosmic surfaces invert. A prop rather than a global scheme, matching
   * `Screen`, `ModeToggle`, `ProfileChips` and the rest — only the cosmic
   * surfaces go dark, the rest of the app stays on the off-white canvas.
   */
  tone?: 'light' | 'cosmic';
  className?: string;
}

/** `text-*` utilities that set something other than colour. */
const NON_COLOUR = /^text-(left|center|right|justify|2xs|xs|sm|base|lg|xl|\d?xl)$/;

/** Does the caller already name a colour, e.g. `text-danger`? */
function hasOwnColour(className: string | undefined): boolean {
  if (!className) return false;
  return className
    .split(/\s+/)
    .some((token) => token.startsWith('text-') && !NON_COLOUR.test(token));
}

/**
 * Named Txt rather than Text so it never shadows react-native's Text in a file
 * that legitimately needs both.
 *
 * Exactly one colour class is ever emitted. Two conflicting `text-*` colours do
 * not resolve by their order in the string — NativeWind decides by the order the
 * utilities land in the compiled stylesheet — so appending one over the
 * variant's own colour silently lost. That is what left cosmic headings
 * near-black on a near-black card, and what made `text-danger` unreliable.
 *
 * So: the caller's colour wins if it gave one, otherwise the tone's.
 */
export function Txt({ variant = 'body', tone = 'light', className, ...rest }: TxtProps) {
  const colour = hasOwnColour(className)
    ? ''
    : colours[tone][MUTED[variant] ? 'muted' : 'primary'];

  return (
    <RNText className={`${variants[variant]} ${colour} ${className ?? ''}`} {...rest} />
  );
}
