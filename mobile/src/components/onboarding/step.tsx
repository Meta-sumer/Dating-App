import { ScrollView, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { Txt } from '@/components/ui/text';
import { TOTAL_STEPS } from '@/features/onboarding/draft';

export interface OnboardingStepProps {
  step: number;
  /** Defaults to the dating flow's length; the couple flow is shorter. */
  totalSteps?: number;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  ctaLabel?: string;
  onContinue: () => void;
  canContinue: boolean;
  loading?: boolean;
  error?: string;
}

/**
 * Shared onboarding scaffold: step counter, centred title/subtitle, the question
 * body, and a Continue button pinned to the bottom (Figma 1052:3550 — content at
 * top 106, 62px gap to the body, CTA at 732 on an 812pt frame).
 *
 * The CTA sits *outside* the ScrollView. An earlier version put it inside with a
 * `flex-1` spacer above it, which pushed it off the bottom of the screen as soon
 * as the keyboard opened — the button was still there, just unreachable.
 */
export function OnboardingStep({
  step,
  totalSteps = TOTAL_STEPS,
  title,
  subtitle,
  children,
  ctaLabel = 'Continue',
  onContinue,
  canContinue,
  loading = false,
  error,
}: OnboardingStepProps) {
  return (
    <Screen edges={['bottom']}>
      <ScrollView
        className="flex-1"
        contentContainerClassName="grow items-center px-5 pb-6 pt-6"
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View className="w-full items-center gap-5">
          <Txt variant="caption" className="text-center text-primary-600">
            Step {step} of {totalSteps}
          </Txt>

          <View className="items-center gap-3">
            <Txt variant="title" className="text-center">
              {title}
            </Txt>
            {subtitle ? (
              <Txt variant="body" className="text-center">
                {subtitle}
              </Txt>
            ) : null}
          </View>
        </View>

        <View className="mt-16 w-full">{children}</View>

        {error ? (
          <Txt variant="caption" className="mt-4 text-center text-danger">
            {error}
          </Txt>
        ) : null}
      </ScrollView>

      <View className="px-5 pb-2 pt-2">
        <Button title={ctaLabel} onPress={onContinue} disabled={!canContinue} loading={loading} />
      </View>
    </Screen>
  );
}
