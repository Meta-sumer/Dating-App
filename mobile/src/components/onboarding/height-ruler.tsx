import { useRef } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { sampled } from '@/theme/tokens';

const MIN_CM = 130;
const MAX_CM = 220;
/** Pixels per centimetre on the ruler — also the scroll snap interval. */
const STEP = 12;

export interface HeightRulerProps {
  /** Always centimetres; the toggle only changes how it is displayed. */
  valueCm: number;
  onChange: (cm: number) => void;
  unit: 'cm' | 'in';
  onUnitChange: (unit: 'cm' | 'in') => void;
}

function toFeetInches(cm: number): string {
  const totalInches = Math.round(cm / 2.54);
  return `${Math.floor(totalInches / 12)}'${totalInches % 12}"`;
}

/**
 * The design's height picker: a unit toggle, the current value, and a ruler you
 * drag under a fixed centre marker.
 *
 * Stored in centimetres whatever the toggle says — `heightCm` is an integer on
 * the profile, and round-tripping through inches would drift a value by a
 * centimetre every time the user flipped the unit.
 */
export function HeightRuler({ valueCm, onChange, unit, onUnitChange }: HeightRulerProps) {
  const ref = useRef<ScrollView>(null);
  const ticks = Array.from({ length: MAX_CM - MIN_CM + 1 }, (_, i) => MIN_CM + i);

  return (
    <View className="w-full items-center gap-5">
      <View className="flex-row rounded-full bg-ink-100 p-1">
        {(['in', 'cm'] as const).map((option) => {
          const active = option === unit;
          return (
            <Pressable
              key={option}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              onPress={() => onUnitChange(option)}
              className={`rounded-full px-6 py-2 ${active ? 'bg-primary-600' : ''}`}
            >
              <Text
                className={`font-body-medium text-xs ${active ? 'text-ink-50' : 'text-ink-500'}`}
              >
                {option === 'in' ? 'Inches' : 'cm'}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <View className="w-full items-center gap-2 rounded-2xl border border-ink-200 py-6">
        <Text className="font-body-semibold text-4xl text-ink-900">
          {unit === 'cm' ? valueCm : toFeetInches(valueCm)}
        </Text>

        <View className="h-14 w-full justify-center">
          {/* The marker is fixed and the ruler moves under it, which is what makes
              the centred number the reading. */}
          <View className="absolute left-1/2 h-9 w-0.5 bg-primary-600" />

          <ScrollView
            ref={ref}
            horizontal
            showsHorizontalScrollIndicator={false}
            snapToInterval={STEP}
            decelerationRate="fast"
            // Half the viewport of padding on each side so the first and last
            // ticks can still reach the centre marker.
            contentContainerStyle={{ paddingHorizontal: 160 }}
            contentOffset={{ x: (valueCm - MIN_CM) * STEP, y: 0 }}
            scrollEventThrottle={32}
            onScroll={(e) => {
              const next = Math.round(e.nativeEvent.contentOffset.x / STEP) + MIN_CM;
              const clamped = Math.min(Math.max(next, MIN_CM), MAX_CM);
              if (clamped !== valueCm) onChange(clamped);
            }}
          >
            {ticks.map((cm) => (
              <View key={cm} style={{ width: STEP }} className="items-center justify-end">
                <View
                  className={cm % 10 === 0 ? 'w-0.5 bg-ink-500' : 'w-px bg-ink-300'}
                  style={{ height: cm % 10 === 0 ? 22 : 12 }}
                />
                {cm % 10 === 0 ? (
                  <Text className="pt-1 font-sans text-2xs" style={{ color: sampled.textMuted }}>
                    {cm}
                  </Text>
                ) : (
                  <View className="h-4" />
                )}
              </View>
            ))}
          </ScrollView>
        </View>

        <Text className="font-sans text-2xs text-ink-500">{unit === 'cm' ? 'cm' : 'feet'}</Text>
      </View>
    </View>
  );
}
