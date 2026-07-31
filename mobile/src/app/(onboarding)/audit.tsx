import { useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, ScrollView, View } from 'react-native';

import { OptionRow } from '@/components/ui/option-row';
import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { Txt } from '@/components/ui/text';
import { useAnswerAudit, useAudit } from '@/features/engagement/hooks';
import { toApiError } from '@/lib/api';
import { sampled } from '@/theme/tokens';

/**
 * Starter audit (Figma "Starter audit", 1052:4105). One question per screen with
 * its own progress, because unlike the optional lifestyle chips these answers
 * directly drive compatibility and are worth asking properly.
 */
export default function AuditScreen() {
  const router = useRouter();
  const { data, isLoading } = useAudit();
  const submit = useAnswerAudit();

  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<Record<string, string>>({});
  const [error, setError] = useState<string>();

  const questions = useMemo(() => data?.questions ?? [], [data]);

  // Seed from any answers already stored, so re-entering resumes rather than restarts.
  useEffect(() => {
    if (!data) return;
    setPicked(Object.fromEntries(data.answers.map((a) => [a.questionId, a.optionId])));
    const firstUnanswered = data.questions.findIndex(
      (q) => !data.answers.some((a) => a.questionId === q.id),
    );
    setIndex(firstUnanswered === -1 ? 0 : firstUnanswered);
  }, [data]);

  const question = questions[index];
  const selected = question ? picked[question.id] : undefined;
  const isLast = index === questions.length - 1;

  async function onNext() {
    if (!question || !selected) return;

    if (!isLast) {
      setIndex((i) => i + 1);
      return;
    }

    setError(undefined);
    try {
      // Submitted as one batch at the end — a dropped connection mid-quiz then
      // loses nothing rather than leaving a half-scored trait profile.
      await submit.mutateAsync(
        Object.entries(picked).map(([questionId, optionId]) => ({ questionId, optionId })),
      );
      router.replace('/(tabs)/discover');
    } catch (err) {
      setError(toApiError(err).message);
    }
  }

  if (isLoading || !question) {
    return (
      <Screen>
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color={sampled.action} />
        </View>
      </Screen>
    );
  }

  return (
    // CTA outside the ScrollView for the same reason as OnboardingStep: inside it,
    // the keyboard pushes the buttons off the bottom of the screen.
    <Screen edges={['bottom']}>
      <ScrollView
        className="flex-1"
        contentContainerClassName="grow items-center px-5 pb-6 pt-6"
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View className="w-full items-center gap-5">
          <Txt variant="caption" className="text-center text-primary-600">
            Question {index + 1} of {questions.length}
          </Txt>

          <View className="items-center gap-3">
            <Txt variant="title" className="text-center">
              {question.prompt}
            </Txt>
            <Txt variant="body" className="text-center">
              There is no right answer — this is what we match on
            </Txt>
          </View>
        </View>

        <View className="mt-16 w-full gap-4">
          {question.options.map((option) => (
            <OptionRow
              key={option.id}
              label={option.label}
              selected={selected === option.id}
              onPress={() => setPicked((prev) => ({ ...prev, [question.id]: option.id }))}
            />
          ))}
        </View>

        {error ? (
          <Txt variant="caption" className="mt-4 text-center text-danger">
            {error}
          </Txt>
        ) : null}
      </ScrollView>

      <View className="gap-3 px-5 pb-2 pt-2">
        <Button
          title={isLast ? 'Finish' : 'Continue'}
          onPress={onNext}
          disabled={!selected}
          loading={submit.isPending}
        />
        <Button
          title="Skip for now"
          variant="ghost"
          onPress={() => router.replace('/(tabs)/discover')}
        />
      </View>
    </Screen>
  );
}
