import { useRouter } from 'expo-router';
import { PhoneOff } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Txt } from '@/components/ui/text';
import { loadCallStage } from '@/features/calls/media';
import { useCalls } from '@/features/calls/provider';
import { sampled } from '@/theme/tokens';

/**
 * The in-call screen.
 *
 * The media half is loaded lazily from `media.ts`, so opening the app in Expo
 * Go never reaches native code that is not there. This file holds only the
 * chrome around it — status, and a hang-up that works whether or not the
 * transport ever came up.
 */
export default function CallScreen() {
  const router = useRouter();
  const { active, supported, hangUp } = useCalls();

  const [failed, setFailed] = useState<string | null>(null);

  // Resolved once, on mount, rather than at import — this is what pulls LiveKit
  // into memory, and it must not happen in a build that cannot run it.
  const CallStage = useMemo(() => (supported ? loadCallStage() : null), [supported]);

  // The server ended the call, or we did. Leaving is the whole reaction.
  useEffect(() => {
    if (!active) router.back();
  }, [active, router]);

  if (!active) return null;

  const video = active.call.kind === 'VIDEO';
  const ringing = active.call.status === 'RINGING';

  return (
    <SafeAreaView edges={['top', 'bottom']} className="flex-1 bg-primary-900">
      <View className="items-center gap-1 px-6 pt-8">
        <Txt variant="title" className="text-2xl text-ink-50">
          {video ? 'Video call' : 'Voice call'}
        </Txt>
        <Txt variant="caption" className="text-ink-300">
          {!supported
            ? 'Calling needs the full app build'
            : (failed ?? (ringing ? 'Ringing…' : 'Connected'))}
        </Txt>
      </View>

      {/* The stage only connects once the callee has answered. Joining a room
          while it is still ringing would publish a camera into an empty call. */}
      {CallStage && !ringing && !failed ? (
        <CallStage
          grant={active.grant}
          video={video}
          onHangUp={() => void hangUp()}
          onFailed={setFailed}
        />
      ) : (
        <View className="flex-1 items-center justify-between px-6 py-10">
          <View className="flex-1 items-center justify-center gap-4">
            {supported && !failed ? <ActivityIndicator color={sampled.canvas} /> : null}
            {!supported ? (
              <Txt variant="caption" className="text-center text-ink-300">
                Expo Go cannot load the call transport. Run a development build to place calls.
              </Txt>
            ) : null}
          </View>

          {/* Always reachable: a call that never connected still has to be
              cancellable, and the stage's own hang-up is not mounted yet. */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="End call"
            onPress={() => void hangUp()}
            className="h-16 w-16 items-center justify-center rounded-full bg-danger"
          >
            <PhoneOff size={26} color={sampled.canvas} />
          </Pressable>
        </View>
      )}
    </SafeAreaView>
  );
}
