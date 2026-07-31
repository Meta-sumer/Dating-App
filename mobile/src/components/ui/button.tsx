import { ActivityIndicator, Pressable, Text, type PressableProps } from 'react-native';

import { sampled } from '@/theme/tokens';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';
type Size = 'sm' | 'md' | 'lg';

/**
 * NÉHO has exactly two button shapes: a filled near-black action and an outlined
 * one on the off-white canvas (Figma 1052:3059 and 1052:3039 respectively).
 */
const container: Record<Variant, string> = {
  primary: 'bg-primary-600 active:bg-primary-700',
  secondary: 'bg-ink-50 border border-ink-300 active:bg-ink-100',
  ghost: 'bg-transparent active:bg-ink-100',
  danger: 'bg-danger active:opacity-80',
};

const label: Record<Variant, string> = {
  primary: 'text-ink-50',
  secondary: 'text-ink-900',
  ghost: 'text-ink-900',
  danger: 'text-ink-50',
};

// The design draws every button at 48px tall with a 10px radius; `md` is that
// button. sm/lg keep the same radius so the family stays visually consistent.
const sizing: Record<Size, string> = {
  sm: 'h-10 px-5 rounded-md',
  md: 'h-12 px-6 rounded-md',
  lg: 'h-14 px-6 rounded-md',
};

// 14px labels throughout — the design never uses a larger button label.
const labelSize: Record<Size, string> = {
  sm: 'text-sm',
  md: 'text-sm',
  lg: 'text-sm',
};

export interface ButtonProps extends Omit<PressableProps, 'children'> {
  title: string;
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  fullWidth?: boolean;
  className?: string;
}

export function Button({
  title,
  variant = 'primary',
  size = 'md',
  loading = false,
  fullWidth = true,
  disabled,
  className,
  ...rest
}: ButtonProps) {
  const isDisabled = disabled || loading;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: Boolean(isDisabled), busy: loading }}
      disabled={isDisabled}
      className={[
        'flex-row items-center justify-center',
        container[variant],
        sizing[size],
        fullWidth ? 'w-full' : 'self-start',
        isDisabled ? 'opacity-50' : '',
        className ?? '',
      ].join(' ')}
      {...rest}
    >
      {loading ? (
        <ActivityIndicator
          color={variant === 'primary' || variant === 'danger' ? '#FFFFFF' : sampled.textMuted}
        />
      ) : (
        <Text className={`font-body-medium ${label[variant]} ${labelSize[size]}`}>{title}</Text>
      )}
    </Pressable>
  );
}
