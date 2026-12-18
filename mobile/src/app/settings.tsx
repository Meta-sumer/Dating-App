import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import {
  BadgeCheck,
  Bell,
  ChevronRight,
  CreditCard,
  Eye,
  Heart,
  ShieldBan,
  Sparkles,
  Users,
  Volume2,
} from 'lucide-react-native';
import { useState } from 'react';
import { Alert, Pressable, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { Txt } from '@/components/ui/text';
import { useAuth } from '@/features/auth/auth-context';
import { useKarma, useNotifications, useSubscription } from '@/features/engagement/hooks';
import { useMyProfile, useSetVisibility, useSubmitVerification } from '@/features/profile/hooks';
import { toApiError } from '@/lib/api';
import { sampled } from '@/theme/tokens';

/** What the settings row reads for each state. */
const VERIFICATION_LABEL: Record<string, string> = {
  NONE: 'Not verified',
  PENDING: 'Under review',
  APPROVED: 'Verified',
  REJECTED: 'Try again',
};

export default function SettingsScreen() {
  const router = useRouter();
  const { signOut } = useAuth();
  const { data: profile } = useMyProfile();
  const { data: subscription } = useSubscription();
  const { data: karma } = useKarma();
  const { data: notifications } = useNotifications();
  const setVisibility = useSetVisibility();
  const submitVerification = useSubmitVerification();

  const [error, setError] = useState<string>();

  /**
   * Verification is a selfie taken now, so this opens the camera rather than the
   * library — a photo chosen from the gallery proves nothing about who is
   * holding the phone.
   */
  async function verify() {
    setError(undefined);

    if (profile?.verification === 'PENDING') {
      Alert.alert('Under review', 'Your selfie is with our team. This usually takes a day.');
      return;
    }
    if (profile?.verification === 'APPROVED') {
      Alert.alert('Verified', 'Your profile is verified. You can re-submit if your photos change.');
    }

    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('Camera needed', 'Allow camera access to verify your profile.');
      return;
    }

    const result = await ImagePicker.launchCameraAsync({ cameraType: ImagePicker.CameraType.front });
    const asset = result.assets?.[0];
    if (result.canceled || !asset) return;

    try {
      await submitVerification.mutateAsync({
        uri: asset.uri,
        width: asset.width,
        height: asset.height,
        mimeType: asset.mimeType,
        fileName: asset.fileName,
      });
      Alert.alert('Sent', 'Our team will review your selfie shortly.');
    } catch (err) {
      setError(toApiError(err).message);
    }
  }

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

      <Group title="Account & Safety">
        <Row
          Icon={BadgeCheck}
          label="Photo verification"
          value={VERIFICATION_LABEL[profile?.verification ?? 'NONE']}
          onPress={verify}
        />
        <Row Icon={ShieldBan} label="Blocked Profiles" onPress={() => router.push('/blocked')} />
        <Row Icon={Users} label="Couple mode" onPress={() => router.push('/couple')} />
      </Group>

      <Group title="Preferences">
        <Row
          Icon={Bell}
          label="Notifications"
          value={
            (notifications?.unreadCount ?? 0) > 0 ? `${notifications?.unreadCount} unread` : undefined
          }
          onPress={() => router.push('/(tabs)/notifications')}
        />
        <Row
          Icon={Volume2}
          label="Sound & Vibration"
          onPress={() => router.push('/notification-settings')}
        />
        <Row Icon={Heart} label="Discovery filters" onPress={() => router.push('/filter')} />
      </Group>

      <Group title="Karma & Subscription">
        <Row
          Icon={CreditCard}
          label="Plan"
          value={subscription?.isActive ? (subscription.name ?? 'NÉHO Beyond') : 'Free'}
          onPress={() => router.push('/subscription')}
        />
        <Row
          Icon={Sparkles}
          label="Karma history"
          value={String(karma?.balance ?? 0)}
          onPress={() => router.push('/karma')}
        />
      </Group>

      <View className="gap-2">
        <Txt variant="label">Privacy & Visibility</Txt>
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
        <Txt variant="label">Account Actions</Txt>
        <Button title="Log Out" variant="secondary" onPress={() => void signOut()} />
        {/* Routes to a screen with a typed confirmation rather than deleting from
            a single tap — the action is irreversible from the app's side. */}
        <Button
          title="Delete Account"
          variant="ghost"
          onPress={() => router.push('/delete-account')}
        />
      </View>
    </Screen>
  );
}

/** A labelled group of rows, as the design stacks them. */
function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View className="gap-2">
      <Txt variant="label">{title}</Txt>
      {children}
    </View>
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
