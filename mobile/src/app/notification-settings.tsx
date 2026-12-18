import { useRouter } from 'expo-router';
import { ChevronLeft } from 'lucide-react-native';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Txt } from '@/components/ui/text';
import { NOTIFICATION_GROUPS, useNotificationPrefs } from '@/features/settings/notification-prefs';
import type { PrefKey } from '@/features/settings/notification-prefs';
import { sampled } from '@/theme/tokens';

/**
 * "Notifications & sound" (design): four groups of switches.
 *
 * Every switch is stored on the device and drives nothing else yet — there is no
 * notification system in the app to suppress. The note at the bottom says so
 * rather than letting the screen imply it is already controlling delivery.
 */
export default function NotificationSettingsScreen() {
  const router = useRouter();
  const { prefs, toggle } = useNotificationPrefs();

  return (
    <SafeAreaView edges={['top']} className="flex-1 bg-ink-50">
      <View className="flex-row items-center gap-3 px-5 pb-3 pt-2">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back"
          onPress={() => router.back()}
          className="h-9 w-9 items-center justify-center rounded-md border border-ink-300"
        >
          <ChevronLeft size={20} color={sampled.textPrimary} />
        </Pressable>
        <Txt variant="title" className="text-xl">
          Notifications &amp; sound
        </Txt>
      </View>

      <ScrollView contentContainerClassName="gap-6 px-5 pb-10" showsVerticalScrollIndicator={false}>
        {NOTIFICATION_GROUPS.map((group) => (
          <View key={group.title} className="gap-1">
            <Txt variant="caption" className="pb-1">
              {group.title}
            </Txt>

            {group.items.map((item) => (
              <Switch
                key={item.key}
                label={item.label}
                on={prefs[item.key as PrefKey]}
                onToggle={() => void toggle(item.key as PrefKey)}
              />
            ))}
          </View>
        ))}

        <Txt variant="caption">
          These are saved on this device. Push notifications are not wired up yet, so nothing is
          delivered or suppressed by them today.
        </Txt>
      </ScrollView>
    </SafeAreaView>
  );
}

function Switch({
  label,
  on,
  onToggle,
}: {
  label: string;
  on: boolean;
  onToggle: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: on }}
      accessibilityLabel={label}
      onPress={onToggle}
      className="flex-row items-center justify-between py-3"
    >
      <Text className="flex-1 font-sans text-sm text-ink-900">{label}</Text>
      <View
        className={`h-6 w-11 justify-center rounded-full px-0.5 ${
          on ? 'bg-primary-600' : 'bg-ink-300'
        }`}
      >
        <View className={`h-5 w-5 rounded-full bg-ink-50 ${on ? 'self-end' : 'self-start'}`} />
      </View>
    </Pressable>
  );
}
