import { type LucideIcon } from 'lucide-react-native';
import { View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Txt } from '@/components/ui/text';
import { colors, sampled } from '@/theme/tokens';

export interface EmptyStateProps {
  Icon?: LucideIcon;
  title: string;
  body?: string;
  /** Optional single action. An empty state with nothing to do is a dead end. */
  actionLabel?: string;
  onAction?: () => void;
  tone?: 'light' | 'cosmic';
}

/**
 * The design's empty screens ("No matches found", "Compatibility is on its way")
 * are all the same shape: a ring-framed icon, a title, one line of explanation
 * and at most one action. One component so they cannot drift apart.
 */
export function EmptyState({
  Icon,
  title,
  body,
  actionLabel,
  onAction,
  tone = 'light',
}: EmptyStateProps) {
  const cosmic = tone === 'cosmic';

  return (
    <View className="items-center gap-3 px-5 py-16">
      {Icon ? (
        <View
          className={`h-16 w-16 items-center justify-center rounded-full border ${
            cosmic ? 'border-cosmic-border bg-cosmic-surface' : 'border-ink-200 bg-ink-100'
          }`}
        >
          <Icon size={26} color={cosmic ? colors.cosmic.textMuted : sampled.textMuted} />
        </View>
      ) : null}

      <Txt variant="title" tone={cosmic ? 'cosmic' : 'light'} className="text-center">
        {title}
      </Txt>

      {body ? (
        <Txt variant="body" tone={cosmic ? 'cosmic' : 'light'} className="text-center">
          {body}
        </Txt>
      ) : null}

      {actionLabel && onAction ? (
        <View className="pt-1">
          <Button title={actionLabel} onPress={onAction} fullWidth={false} />
        </View>
      ) : null}
    </View>
  );
}
