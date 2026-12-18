import {
  LiveKitRoom,
  registerGlobals,
  useLocalParticipant,
  useTracks,
  VideoTrack,
} from '@livekit/react-native';
import { Track } from 'livekit-client';
import { Mic, MicOff, PhoneOff, Video, VideoOff } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { Txt } from '@/components/ui/text';
import { sampled } from '@/theme/tokens';
import type { CallGrant } from '@/types/api';

/**
 * The media half of a call: the video surfaces and the controls that act on the
 * live tracks.
 *
 * **This module imports LiveKit at the top level and must only ever be reached
 * through a lazy `require`** — see `media.ts`. Metro bundles it either way, but
 * evaluating it in Expo Go would touch native code that is not there. Nothing
 * outside `media.ts` should import this file.
 *
 * Connection lives here rather than in the caller because the SDK's hooks read
 * from `LiveKitRoom`'s context; managing a `Room` by hand would mean
 * re-implementing track subscription to render a single picture.
 */

// One-time global setup. Safe at module scope: this file is only evaluated once
// the native module has already been confirmed present.
registerGlobals();

export interface CallStageProps {
  grant: CallGrant;
  video: boolean;
  onHangUp: () => void;
  onFailed: (message: string) => void;
}

export function CallStage({ grant, video, onHangUp, onFailed }: CallStageProps) {
  return (
    <LiveKitRoom
      serverUrl={grant.url}
      token={grant.token}
      connect
      audio
      video={video}
      onError={() => onFailed('Could not connect to the call.')}
    >
      <Stage video={video} onHangUp={onHangUp} />
    </LiveKitRoom>
  );
}

function Stage({ video, onHangUp }: { video: boolean; onHangUp: () => void }) {
  const { localParticipant, isMicrophoneEnabled, isCameraEnabled } = useLocalParticipant();

  // Camera tracks only. Screen share is not a feature here, and subscribing to
  // it would render a surface the product never offers.
  const tracks = useTracks([Track.Source.Camera]);
  const remote = tracks.find((t) => !t.participant.isLocal);
  const local = tracks.find((t) => t.participant.isLocal);

  return (
    <View className="flex-1 justify-between">
      <View className="flex-1">
        {video ? (
          <>
            {remote ? (
              <VideoTrack trackRef={remote} style={{ flex: 1 }} objectFit="cover" />
            ) : (
              <View className="flex-1 items-center justify-center">
                <Txt variant="caption" className="text-ink-300">
                  Waiting for their camera…
                </Txt>
              </View>
            )}

            {/* Picture-in-picture self view, as the design places it. */}
            {local ? (
              <View className="absolute right-4 top-4 h-40 w-28 overflow-hidden rounded-xl bg-ink-900">
                <VideoTrack trackRef={local} style={{ flex: 1 }} objectFit="cover" mirror />
              </View>
            ) : null}
          </>
        ) : (
          <View className="flex-1 items-center justify-center">
            <Txt variant="caption" className="text-ink-300">
              Connected
            </Txt>
          </View>
        )}
      </View>

      <View className="flex-row items-center justify-center gap-5 pb-10">
        <Control
          on={isMicrophoneEnabled}
          OnIcon={Mic}
          OffIcon={MicOff}
          label={isMicrophoneEnabled ? 'Mute' : 'Unmute'}
          onPress={() => void localParticipant.setMicrophoneEnabled(!isMicrophoneEnabled)}
        />

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="End call"
          onPress={onHangUp}
          className="h-16 w-16 items-center justify-center rounded-full bg-danger"
        >
          <PhoneOff size={26} color={sampled.canvas} />
        </Pressable>

        {video ? (
          <Control
            on={isCameraEnabled}
            OnIcon={Video}
            OffIcon={VideoOff}
            label={isCameraEnabled ? 'Turn camera off' : 'Turn camera on'}
            onPress={() => void localParticipant.setCameraEnabled(!isCameraEnabled)}
          />
        ) : (
          <View className="h-14 w-14" />
        )}
      </View>
    </View>
  );
}

function Control({
  on,
  OnIcon,
  OffIcon,
  label,
  onPress,
}: {
  on: boolean;
  OnIcon: typeof Mic;
  OffIcon: typeof MicOff;
  label: string;
  onPress: () => void;
}) {
  const Icon = on ? OnIcon : OffIcon;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      className={`h-14 w-14 items-center justify-center rounded-full ${
        on ? 'bg-ink-50/15' : 'bg-ink-50/40'
      }`}
    >
      <Icon size={22} color={sampled.canvas} />
    </Pressable>
  );
}
