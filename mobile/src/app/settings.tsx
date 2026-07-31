import { useRouter } from 'expo-router';
import {
  Bell,
  ChevronRight,
  CreditCard,
  Eye,
  Heart,
  ShieldBan,
  Sparkles,
  Users,
} from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { Txt } from '@/components/ui/text';
import { useAuth } from '@/features/auth/auth-context';
import { useKarma, useNotifications, useSubscription } from '@/features/engagement/hooks';
import { useMyProfile, useSetVisibility } from '@/features/profile/hooks';
import { toApiError } from '@/lib/api';
import { sampled } from '@/theme/tokens';

export default function SettingsScreen() {
  const router = useRouter();
  const { signOut } = useAuth();
  const { data: profile } = useMyProfile();
  const { data: subscription } = useSubscription();
  const { data: karma } = useKarma();
  const { data: notifications } = useNotifications();
  const setVisibility = useSetVisibility();

  const [error, setError] = useState<string>();

  return (
    <Screen scroll edges={['top', 'bottom']} contentClassName="gap-6 pt-2">
      <View className="flex-row items-center justify-between">
        <Txt variant="title" className="text-2xl">
          Settings
        </Txt>
        <Pressable onPress={() => router.back()} accessibilityRole="button">
          <Txt variant="label">Close</Txt>
        </Pressable>
      </View>

      <View className="gap-2">
        <Row
          Icon={CreditCard}
          label="Plan"
          value={subscription?.subscription.tier === 'FREE' ? 'Free' : `Ného ${subscription?.subscription.tier === 'PLUS' ? 'Plus' : 'Premium'}`}
          onPress={() => router.push('/subscription')}
        />
        <Row
          Icon={Sparkles}
          label="Karma"
          value={String(karma?.balance ?? 0)}
          onPress={() => router.push('/karma')}
        />
        <Row
          Icon={Bell}
          label="Notifications"
          value={
            (notifications?.unreadCount ?? 0) > 0 ? `${notifications?.unreadCount} unread` : undefined
          }
          onPress={() => router.push('/notifications')}
        />
        <Row Icon={Users} label="Couple mode" onPress={() => router.push('/couple')} />
        <Row Icon={Heart} label="Discovery filters" onPress={() => router.push('/filter')} />
        <Row Icon={ShieldBan} label="Blocked profiles" onPress={() => router.push('/blocked')} />
      </View>

      <View className="gap-2">
        <Txt variant="label">Visibility</Txt>
        <Pressable
          accessibilityRole="switch"
          accessibilityState={{ checked: profile?.isVisible ?? true }}
          onPress={async () => {
            setError(undefined);
            try {
              await setVisibility.mutateAsync(!(profile?.isVisible ?? true));
            } catch (err) {
              setError(toApiError(err).message);
            }
          }}
          className="flex-row items-center justify-between rounded-md border border-ink-300 px-5 py-3"
        >
          <View className="flex-1 flex-row items-center gap-3">
            <Eye size={18} color={sampled.textPrimary} />
            <View className="flex-1">
              <Txt variant="label">Show me in discovery</Txt>
              <Txt variant="caption">
                {profile?.isVisible === false
                  ? 'You are hidden. Existing matches can still message you.'
                  : 'Your profile can appear in other people’s decks.'}
              </Txt>
            </View>
          </View>
          <View
            className={`h-6 w-11 justify-center rounded-full px-0.5 ${
              profile?.isVisible === false ? 'bg-ink-300' : 'bg-primary-600'
            }`}
          >
            <View
              className={`h-5 w-5 rounded-full bg-ink-50 ${
                profile?.isVisible === false ? 'self-start' : 'self-end'
              }`}
            />
          </View>
        </Pressable>
      </View>

      {error ? (
        <Txt variant="caption" className="text-danger">
          {error}
        </Txt>
      ) : null}

      <View className="gap-3 pt-2">
        <Button title="Sign out" variant="secondary" onPress={() => void signOut()} />
        {/* Routes to a screen with a typed confirmation rather than deleting from
            a single tap — the action is irreversible from the app's side. */}
        <Button
          title="Delete account"
          variant="ghost"
          onPress={() => router.push('/delete-account')}
        />
      </View>
    </Screen>
  );
}

function Row({
  Icon,
  label,
  value,
  onPress,
}: {
  Icon: typeof Bell;
  label: string;
  value?: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      className="flex-row items-center gap-3 rounded-md border border-ink-300 px-5 py-3 active:opacity-70"
    >
      <Icon size={18} color={sampled.textPrimary} />
      <Txt variant="label" className="flex-1">
        {label}
      </Txt>
      {value ? <Txt variant="caption">{value}</Txt> : null}
      <ChevronRight size={18} color={sampled.textMuted} />
    </Pressable>
  );
}
