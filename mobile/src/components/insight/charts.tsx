import { Text, View } from 'react-native';
import Svg, { Circle, G } from 'react-native-svg';

import { colors } from '@/theme/tokens';

/**
 * The four Risk & Resilience series, in the order the server returns them.
 *
 * These are chart colours, not design tokens — the token file carries one accent
 * ramp and the cosmic surfaces, neither of which gives four hues that stay apart
 * on a dark canvas. Keyed by dimension so the donut, the legend and the
 * breakdown rows cannot drift out of step.
 */
export const DIMENSION_COLOR: Record<string, string> = {
  emotional_safety: '#E2657A',
  stability: '#7B6CF6',
  trust: '#3FBFA3',
  conflict_response: '#D9A441',
};

export const DIMENSION_FALLBACK = '#8A8AA3';

export function colorForDimension(key: string): string {
  return DIMENSION_COLOR[key] ?? DIMENSION_FALLBACK;
}

/**
 * A single-value progress ring (the 68% on each facet card).
 *
 * Drawn with a rotated stroke-dash rather than an arc path: one circle, no path
 * maths, and the sweep is just a fraction of the circumference.
 */
export function ProgressRing({
  value,
  size = 56,
  stroke = 5,
  color,
  label,
}: {
  /** 0..100 */
  value: number;
  size?: number;
  stroke?: number;
  color?: string;
  label?: string;
}) {
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(value, 100));
  const tint = color ?? colors.cosmic.textPrimary;

  return (
    <View style={{ width: size, height: size }} className="items-center justify-center">
      <Svg width={size} height={size}>
        {/* -90° so the sweep starts at twelve o'clock rather than three. */}
        <G rotation={-90} origin={`${size / 2}, ${size / 2}`}>
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke={colors.cosmic.border}
            strokeWidth={stroke}
            fill="none"
          />
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke={tint}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={circumference * (1 - clamped / 100)}
            fill="none"
          />
        </G>
      </Svg>

      <View className="absolute items-center">
        <Text
          className="font-body-semibold text-xs"
          style={{ color: colors.cosmic.textPrimary }}
        >
          {label ?? `${Math.round(clamped)}%`}
        </Text>
      </View>
    </View>
  );
}

export interface DonutSegment {
  key: string;
  /** 0..100 — each dimension's own score, not a share of a whole. */
  value: number;
}

/**
 * The Risk & Resilience donut.
 *
 * The ring is split into equal arcs, one per dimension, and each arc is filled
 * to its own score. Sizing the arcs by value instead would read as "share of
 * resilience", which these numbers are not — they are four independent scores.
 */
export function ResilienceDonut({
  segments,
  overall,
  size = 180,
  stroke = 14,
}: {
  segments: DonutSegment[];
  overall: number;
  size?: number;
  stroke?: number;
}) {
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const count = Math.max(segments.length, 1);
  const arc = circumference / count;
  /** A hair of empty space so neighbouring arcs stay visually distinct. */
  const gap = Math.min(arc * 0.06, 6);

  return (
    <View style={{ width: size, height: size }} className="items-center justify-center">
      <Svg width={size} height={size}>
        <G rotation={-90} origin={`${size / 2}, ${size / 2}`}>
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke={colors.cosmic.border}
            strokeWidth={stroke}
            fill="none"
          />

          {segments.map((segment, index) => {
            const filled = Math.max(0, Math.min(segment.value, 100)) / 100;
            const length = Math.max(arc - gap, 0) * filled;

            return (
              <Circle
                key={segment.key}
                cx={size / 2}
                cy={size / 2}
                r={radius}
                stroke={colorForDimension(segment.key)}
                strokeWidth={stroke}
                strokeLinecap="butt"
                // Draw `length`, then skip the rest of the ring; the offset walks
                // each segment round to its own slot.
                strokeDasharray={`${length} ${circumference - length}`}
                strokeDashoffset={-arc * index}
                fill="none"
              />
            );
          })}
        </G>
      </Svg>

      <View className="absolute items-center">
        <Text
          className="font-body-semibold text-2xl"
          style={{ color: colors.cosmic.textPrimary }}
        >
          {Math.round(overall)}%
        </Text>
        <Text className="font-sans text-2xs" style={{ color: colors.cosmic.textMuted }}>
          Overall
        </Text>
        <Text className="font-sans text-2xs" style={{ color: colors.cosmic.textMuted }}>
          Resilience
        </Text>
      </View>
    </View>
  );
}

/** The dotted key under the donut. */
export function DonutLegend({ items }: { items: { key: string; label: string }[] }) {
  return (
    <View className="flex-row flex-wrap items-center justify-center gap-x-4 gap-y-1.5">
      {items.map((item) => (
        <View key={item.key} className="flex-row items-center gap-1.5">
          <View
            className="h-1.5 w-1.5 rounded-full"
            style={{ backgroundColor: colorForDimension(item.key) }}
          />
          <Text className="font-sans text-2xs" style={{ color: colors.cosmic.textMuted }}>
            {item.label}
          </Text>
        </View>
      ))}
    </View>
  );
}
