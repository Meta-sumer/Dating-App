import { useRouter } from 'expo-router';
import { Check, Circle, X } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { Txt } from '@/components/ui/text';
import { completeness, profileTasks } from '@/features/profile/completeness';
import { useMyProfile } from '@/features/profile/hooks';
import { colors, sampled } from '@/theme/tokens';

export default function CompleteProfileScreen() {
  const router = useRouter();
  const { data: profile } = useMyProfile();

  if (!profile) {
    return (
      <Screen contentClassName="items-center justify-center">
        <Txt variant="body">Loading your profile…</Txt>
      </Screen>
    );
  }

  const tasks = profileTasks(profile);
  const remaining = tasks.filter((t) => !t.done);
  const blocking = remaining.filter((t) => t.required);

  return (
    <Screen scroll contentClassName="gap-5 pt-2">
      <View className="flex-row items-start justify-between">
        <View className="flex-1 gap-1">
          <Txt variant="title" className="text-2xl">
            Complete your profile
          </Txt>
          <Txt variant="caption">
            {remaining.length === 0
              ? 'Everything is filled in. Nice.'
              : `${completeness(profile)}% done — ${remaining.length} thing${
                  remaining.length === 1 ? '' : 's'
                } left.`}
          </Txt>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close"
          onPress={() => router.back()}
          className="h-9 w-9 items-center justify-center"
        >
          <X size={22} color={sampled.textPrimary} />
        </Pressable>
      </View>

      {blocking.length > 0 ? (
        <View className="gap-1 rounded-md border border-ink-300 bg-ink-100 px-4 py-3">
          <Txt variant="label">You will not appear in discovery yet</Txt>
          <Txt variant="caption">
            {blocking.map((t) => t.label).join(' and ')} {blocking.length === 1 ? 'is' : 'are'} still
            missing.
          </Txt>
        </View>
      ) : null}

      <View className="gap-2">
        {tasks.map((task) => (
          <Pressable
            key={task.key}
            accessibilityRole="button"
            accessibilityState={{ checked: task.done }}
            onPress={() => router.push(task.href)}
            className="flex-row items-center gap-3 rounded-md border border-ink-300 px-4 py-3 active:opacity-70"
          >
            {task.done ? (
              <View className="h-5 w-5 items-center justify-center rounded-full bg-primary-600">
                <Check size={13} color={sampled.canvas} />
              </View>
            ) : (
              <Circle size={20} color={colors.ink[400]} />
            )}
            <Txt
              variant="label"
              className={`flex-1 ${task.done ? 'text-ink-500 line-through' : ''}`}
            >
              {task.label}
            </Txt>
            {task.required && !task.done ? (
              <Txt variant="caption" className="text-danger">
                Required
              </Txt>
            ) : null}
          </Pressable>
        ))}
      </View>

      <Button
        title={remaining[0] ? 'Do the next one' : 'Back to your profile'}
        onPress={() => (remaining[0] ? router.push(remaining[0].href) : router.back())}
      />
    </Screen>
  );
}
