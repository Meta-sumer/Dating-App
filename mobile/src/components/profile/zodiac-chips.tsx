import { Moon, Sparkle, Sunrise, Sun } from 'lucide-react-native';
import { Text, View } from 'react-native';

import { colors, sampled } from '@/theme/tokens';
import type { Chart } from '@/types/api';

export interface ZodiacChipsProps {
  chart: Chart;
  /** Cosmic mode inverts the canvas, so the chips have to invert with it. */
  tone?: 'light' | 'cosmic';
  /**
   * Shows the "add your birth time" hint under the row. Only worth saying on
   * your own profile — you cannot fix someone else's missing birth time.
   */
  showPrecisionHint?: boolean;
}

/**
 * Sun / Rising / Moon and the Vedic nakshatra.
 *
 * Rising is genuinely absent without a birth time and place, so its chip is not
 * rendered rather than being shown empty or guessed. The nakshatra reads
 * "Rohini · 2" — the pada is part of the placement, not decoration.
 */
export function ZodiacChips({ chart, tone = 'light', showPrecisionHint = false }: ZodiacChipsProps) {
  const cosmic = tone === 'cosmic';
  const iconColor = cosmic ? colors.cosmic.textMuted : sampled.textMuted;

  const chips = [
    { key: 'sun', Icon: Sun, label: `${chart.sun} sun` },
    chart.rising && { key: 'rising', Icon: Sunrise, label: `${chart.rising} rising` },
    chart.moon && { key: 'moon', Icon: Moon, label: `${chart.moon} moon` },
    chart.nakshatra && {
      key: 'nakshatra',
      Icon: Sparkle,
      label: chart.nakshatraPada ? `${chart.nakshatra} · ${chart.nakshatraPada}` : chart.nakshatra,
    },
  ].filter((c): c is { key: string; Icon: typeof Sun; label: string } => Boolean(c));

  return (
    <View className="gap-2">
      <View className="flex-row flex-wrap gap-1.5">
        {chips.map(({ key, Icon, label }) => (
          <View
            key={key}
            className={`flex-row items-center gap-1.5 rounded-full px-2.5 py-2 ${
              cosmic ? 'bg-cosmic-raised' : 'bg-ink-300/10'
            }`}
          >
            <Icon size={13} color={iconColor} />
            <Text
              className={`font-sans text-2xs ${cosmic ? 'text-cosmic-textPrimary' : 'text-ink-900'}`}
            >
              {label}
            </Text>
          </View>
        ))}
      </View>

      {showPrecisionHint && chart.precision === 'approximate' ? (
        <Text className={`font-sans text-2xs ${cosmic ? 'text-cosmic-textMuted' : 'text-ink-500'}`}>
          Add your birth time to get your rising sign and a more exact moon.
        </Text>
      ) : null}
    </View>
  );
}
