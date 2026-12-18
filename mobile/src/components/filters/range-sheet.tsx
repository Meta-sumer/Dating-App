import { X } from 'lucide-react-native';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Modal, PanResponder, Pressable, Text, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { sampled } from '@/theme/tokens';

const THUMB = 22;

export interface RangeSheetProps {
  visible: boolean;
  title: string;
  subtitle?: string;
  min: number;
  max: number;
  /** Current [low, high]; both are clamped into [min, max] when the sheet opens. */
  value: [number, number];
  /** Labels at each end of the track, e.g. `20-25 years` / `60+ years`. */
  formatLow: (low: number) => string;
  formatHigh: (high: number) => string;
  /**
   * Drops the low thumb and fills from the start of the track — for a ceiling
   * like "Within 20 Km", which has an upper bound but no lower one.
   */
  single?: boolean;
  onApply: (value: [number, number]) => void;
  onClose: () => void;
}

/**
 * Dual-thumb range sheet (design: Age Range, Distance).
 *
 * Built on gesture-handler directly rather than adding a slider package: the
 * project ships none, and a new dependency would also have to clear the Expo Go
 * constraint that pins gesture-handler to 2.x.
 *
 * The track measures itself with `onLayout` instead of assuming a width — the
 * sheet's usable width differs by device, and a hard-coded track puts both
 * thumbs in the wrong place everywhere except the phone it was tuned on.
 *
 * Nothing is committed until Apply, so a fumbled drag costs nothing.
 */
export function RangeSheet({
  visible,
  title,
  subtitle = 'Choose what feels comfortable for you.',
  min,
  max,
  value,
  formatLow,
  formatHigh,
  single = false,
  onApply,
  onClose,
}: RangeSheetProps) {
  const [width, setWidth] = useState(0);
  const [low, setLow] = useState(value[0]);
  const [high, setHigh] = useState(value[1]);

  const clamp = (v: number) => Math.min(Math.max(v, min), max);

  // Re-seed on every open: the sheet stays mounted between visits, so otherwise
  // it would reopen showing the last uncommitted drag rather than saved state.
  useEffect(() => {
    if (!visible) return;
    setLow(clamp(value[0]));
    setHigh(clamp(value[1]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, value[0], value[1], min, max]);

  const usable = Math.max(width - THUMB, 1);
  const span = Math.max(max - min, 1);

  const toX = (v: number) => ((clamp(v) - min) / span) * usable;
  const toValue = (x: number) => Math.round((Math.min(Math.max(x, 0), usable) / usable) * span) + min;

  // The thumbs may meet but never cross — a low above high is not a range.
  const moveLow = (x: number) => setLow(Math.min(toValue(x), high));
  const moveHigh = (x: number) => setHigh(Math.max(toValue(x), low));

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Dismiss"
        onPress={onClose}
        className="flex-1 justify-end bg-primary-900/40"
      >
        <Pressable
          onPress={(e) => e.stopPropagation()}
          className="rounded-t-[24px] bg-ink-50 px-5 pb-8 pt-5"
        >
          <View className="flex-row items-center justify-between">
            <Text className="font-body-semibold text-lg text-ink-900">{title}</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close"
              onPress={onClose}
              hitSlop={8}
            >
              <X size={20} color={sampled.textPrimary} />
            </Pressable>
          </View>

          <Text className="mt-1.5 font-sans text-sm text-ink-500">{subtitle}</Text>

          <View className="mt-6 flex-row items-center justify-between">
            {single ? <View /> : <Text className="font-sans text-xs text-ink-500">{formatLow(low)}</Text>}
            <Text className="font-sans text-xs text-ink-500">{formatHigh(high)}</Text>
          </View>

          <View
            className="mt-3 justify-center"
            style={{ height: THUMB + 12 }}
            onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
          >
            <View
              className="h-1.5 rounded-full bg-ink-200"
              style={{ marginHorizontal: THUMB / 2 }}
            />
            <View
              className="absolute h-1.5 rounded-full bg-primary-600"
              style={{
                left: (single ? 0 : toX(low)) + THUMB / 2,
                width: Math.max(toX(high) - (single ? 0 : toX(low)), 0),
              }}
            />

            {single ? null : <Thumb x={toX(low)} onMove={moveLow} label="Minimum" />}
            <Thumb x={toX(high)} onMove={moveHigh} label="Maximum" />
          </View>

          <Button title="Apply" className="mt-6" onPress={() => onApply([low, high])} />
        </Pressable>
      </Pressable>
    </Modal>
  );
}

/**
 * PanResponder rather than gesture-handler: a Modal renders into its own native
 * view tree, and gesture-handler needs a root of its own inside it to see any
 * touches at all. PanResponder is part of React Native itself and has no such
 * requirement — which for two draggable circles is the whole feature set needed.
 */
function Thumb({
  x,
  onMove,
  label,
}: {
  x: number;
  onMove: (x: number) => void;
  label: string;
}) {
  // The responder is created once; `xRef` is what keeps it reading the current
  // position, since the closure captured on mount would otherwise see the
  // first render's `x` for the whole drag.
  // Both go through refs because the responder is built once: a closure created
  // on mount would keep reporting the first render's position, and would call a
  // stale `onMove` that still sees the other thumb's original value.
  const xRef = useRef(x);
  xRef.current = x;

  const moveRef = useRef(onMove);
  moveRef.current = onMove;

  const startRef = useRef(x);

  const responder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: () => {
          startRef.current = xRef.current;
        },
        onPanResponderMove: (_e, g) => moveRef.current(startRef.current + g.dx),
      }),
    [],
  );

  return (
    <View
      {...responder.panHandlers}
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      hitSlop={12}
      className="absolute rounded-full border-2 border-ink-50 bg-primary-600"
      style={{ width: THUMB, height: THUMB, left: x }}
    />
  );
}
