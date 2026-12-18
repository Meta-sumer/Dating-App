import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { AppleMark, GoogleMark, MailMark } from '@/components/ui/brand-marks';
import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { Txt } from '@/components/ui/text';
import { Wordmark } from '@/components/ui/wordmark';

/**
 * The entry point for a signed-out user.
 *
 * Google and Apple are drawn because the design has them, but neither is wired:
 * each needs OAuth client ids that do not exist in this project yet (a Google
 * client per platform, an Apple service id and key). Pressing one says so
 * instead of failing silently — a button that looks live and does nothing is
 * worse than one that explains itself.
 *
 * The vertical rhythm comes from weighted spacers rather than fixed offsets.
 * The design puts the wordmark high, drops the phone button well below the
 * "Or", and lifts the login line off the bottom edge; expressed as ratios those
 * proportions survive on a short screen and a tall one alike, which margins
 * tuned to one device would not.
 */
export default function GetStartedScreen() {
  const router = useRouter();
  const [notice, setNotice] = useState<string>();

  return (
    <Screen edges={['top', 'bottom']} contentClassName="px-5">
      <Spacer flex={17} />

      <View className="items-center">
        <Wordmark size="lg" />
      </View>

      <Spacer flex={5} />

      <View className="items-center gap-1">
        <Txt variant="title" className="text-center">
          Get started
        </Txt>
        <Txt variant="body" className="text-center">
          Create your account to continue
        </Txt>
      </View>

      <Spacer flex={7} />

      <View className="gap-5">
        <Social
          mark={<MailMark />}
          label="Continue with Email"
          onPress={() => router.push('/(auth)/register')}
        />
        <Social
          mark={<GoogleMark />}
          label="Continue with Google"
          onPress={() => setNotice('Google sign-in needs its client IDs configured first.')}
        />
        <Social
          mark={<AppleMark />}
          label="Continue with Apple"
          onPress={() => setNotice('Apple sign-in needs its service ID configured first.')}
        />
      </View>

      <Spacer flex={6} />

      <View className="flex-row items-center gap-3">
        <View className="h-px flex-1 bg-ink-300" />
        <Txt variant="caption">Or</Txt>
        <View className="h-px flex-1 bg-ink-300" />
      </View>

      <Spacer flex={10} />

      <Button title="Sign in with Phone number" onPress={() => router.push('/(auth)/phone')} />

      {notice ? (
        <Txt variant="caption" className="pt-3 text-center">
          {notice}
        </Txt>
      ) : null}

      <Spacer flex={4} />

      <Pressable
        accessibilityRole="button"
        onPress={() => router.push('/(auth)/login')}
        className="items-center"
      >
        <Text className="font-sans text-sm text-ink-500">
          Already have an account? <Text className="font-body-semibold text-ink-900">Log In</Text>
        </Text>
      </Pressable>

      <Spacer flex={6} />
    </Screen>
  );
}

/**
 * Proportional gap. The weights are the design's spacing read as ratios, so the
 * height left over after the fixed content is shared out the same way whatever
 * the screen — see the note on the screen above.
 */
function Spacer({ flex }: { flex: number }) {
  return <View style={{ flex }} />;
}

function Social({
  mark,
  label,
  onPress,
}: {
  mark: React.ReactNode;
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      className="h-14 flex-row items-center justify-center gap-2.5 rounded-md border border-ink-300 active:bg-ink-100"
    >
      {mark}
      <Text className="font-body-medium text-sm text-ink-900">{label}</Text>
    </Pressable>
  );
}
