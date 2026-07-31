import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

import { OnboardingStep } from '@/components/onboarding/step';
import { Txt } from '@/components/ui/text';
import { usePromptCatalogue } from '@/features/engagement/hooks';
import { useMyProfile, useSavePrompts } from '@/features/profile/hooks';
import { toApiError } from '@/lib/api';
import { sampled } from '@/theme/tokens';

const MAX_PROMPTS = 3;

/** Prompt answers — the design's "What Matters to you" cards (Figma 1052:4861). */
export default function PromptsScreen() {
  const router = useRouter();
  const { data: catalogue } = usePromptCatalogue();
  const { data: profile } = useMyProfile();
  const save = useSavePrompts();

  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [error, setError] = useState<string>();

  useEffect(() => {
    if (!profile) return;
    setAnswers(Object.fromEntries(profile.prompts.map((p) => [p.slug, p.answer])));
  }, [profile]);

  const chosen = Object.entries(answers).filter(([, a]) => a.trim().length > 0);
  const atLimit = chosen.length >= MAX_PROMPTS;

  async function onContinue() {
    setError(undefined);
    try {
      await save.mutateAsync(
        chosen.map(([promptSlug, answer]) => ({ promptSlug, answer: answer.trim() })),
      );
      router.push('/(onboarding)/audit');
    } catch (err) {
      setError(toApiError(err).message);
    }
  }

  return (
    <OnboardingStep
      step={8}
      title="Say something real"
      subtitle={`Answer up to ${MAX_PROMPTS} — these are what people reply to`}
      canContinue
      loading={save.isPending}
      onContinue={onContinue}
      error={error}
    >
      <View className="gap-4">
        {(catalogue ?? []).map((prompt) => {
          const value = answers[prompt.slug] ?? '';
          const answered = value.trim().length > 0;
          // At the limit, unanswered prompts are disabled rather than hidden, so
          // the list does not reflow underneath the person as they type.
          const disabled = atLimit && !answered;

          return (
            <View
              key={prompt.slug}
              className={`gap-2 rounded-[24px] border p-4 ${
                answered ? 'border-ink-500' : 'border-ink-300/30'
              } ${disabled ? 'opacity-40' : ''}`}
            >
              <View className="flex-row items-center justify-between">
                <Text className="flex-1 font-body-medium text-sm text-ink-900">
                  {prompt.question}
                </Text>
                {answered ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Clear ${prompt.question}`}
                    onPress={() =>
                      setAnswers((prev) => {
                        const next = { ...prev };
                        delete next[prompt.slug];
                        return next;
                      })
                    }
                  >
                    <Txt variant="caption">Clear</Txt>
                  </Pressable>
                ) : null}
              </View>

              <TextInput
                value={value}
                editable={!disabled}
                onChangeText={(v) => setAnswers((prev) => ({ ...prev, [prompt.slug]: v }))}
                placeholder="Your answer"
                placeholderTextColor={sampled.border}
                multiline
                maxLength={300}
                className="font-sans text-sm text-ink-900"
              />
            </View>
          );
        })}
      </View>
    </OnboardingStep>
  );
}
