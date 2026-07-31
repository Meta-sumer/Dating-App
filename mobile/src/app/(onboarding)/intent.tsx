import { useRouter } from 'expo-router';
import { Pressable, Text, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { Txt } from '@/components/ui/text';
import { Wordmark } from '@/components/ui/wordmark';
import { useOnboardingDraft } from '@/features/onboarding/draft';
import { INTENTS } from '@/features/profile/labels';
import type { Intent } from '@/types/api';

/**
 * Intent selection (Figma 1052:3474). Runs before the numbered steps because it
 * decides which flow you are in. The choice lives in the onboarding draft until
 * step 4, since `PUT /profiles/me/intent` needs a profile row to write to.
 */
export default function IntentScreen() {
  const router = useRouter();
  const { draft, set } = useOnboardingDraft();
  const intent = draft.intent;
  const setIntent = (v: Intent) => set('intent', v);

  return (
    <Screen scroll contentClassName="items-center">
      <View className="h-28 justify-end">
        <Wordmark />
      </View>

      <View className="mt-14 w-full items-center gap-10">
        <View className="items-center gap-3">
          <Txt variant="title" className="text-center">
            How do you want to use Ného?
          </Txt>
          <Txt variant="body" className="text-center">
            You can change this later in settings
          </Txt>
        </View>

        <View className="w-full gap-4">
          {INTENTS.map((option) => {
            const selected = intent === option.value;
            return (
              <Pressable
                key={option.value}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                onPress={() => setIntent(option.value)}
                className={`w-full gap-1 rounded-md border px-5 py-4 ${
                  selected ? 'border-primary-600 bg-primary-600' : 'border-ink-300'
                }`}
              >
                <Text
                  className={`font-body-medium text-sm ${selected ? 'text-ink-50' : 'text-ink-900'}`}
                >
                  {option.label}
                </Text>
                <Text className={`font-sans text-xs ${selected ? 'text-ink-300' : 'text-ink-500'}`}>
                  {option.detail}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Button
          title="Continue"
          onPress={() => router.push('/(onboarding)/name')}
        />
      </View>
    </Screen>
  );
}
