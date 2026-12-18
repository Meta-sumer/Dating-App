import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { Pause, Play } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';

import { resolveMediaUrl } from '@/lib/api';
import { sampled } from '@/theme/tokens';

/** Bar heights for the waveform, as a fraction of the track height. */
const BARS = [0.35, 0.6, 0.85, 0.5, 0.7, 1, 0.45, 0.8, 0.55, 0.9, 0.4, 0.65, 0.75, 0.5, 0.3];

function clock(ms: number | null): string {
  if (!ms || ms <= 0) return '00:00';
  const total = Math.round(ms / 1000);
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

/**
 * A voice note: play/pause, a waveform that fills as it plays, and the duration.
 *
 * The waveform is a fixed pattern, not the real amplitude envelope — decoding the
 * audio to draw an accurate one would mean downloading and analysing every clip
 * in the thread. It shows progress honestly; it just does not claim to show the
 * shape of the sound.
 */
export function VoiceBubble({
  url,
  durationMs,
  mine,
}: {
  url: string;
  durationMs: number | null;
  mine: boolean;
}) {
  const player = useAudioPlayer({ uri: resolveMediaUrl(url) });
  const status = useAudioPlayerStatus(player);

  const total = status.duration ? status.duration * 1000 : durationMs;
  const progress = total && total > 0 ? Math.min((status.currentTime * 1000) / total, 1) : 0;

  const tint = mine ? sampled.canvas : sampled.textPrimary;
  const dim = mine ? 'bg-ink-300/50' : 'bg-ink-300';
  const lit = mine ? 'bg-ink-50' : 'bg-primary-600';

  return (
    <View className="flex-row items-center gap-3" style={{ minWidth: 190 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={status.playing ? 'Pause voice message' : 'Play voice message'}
        onPress={() => {
          if (status.playing) {
            player.pause();
            return;
          }
          // Replaying after it ended needs an explicit rewind; otherwise play()
          // resumes from the end and appears to do nothing.
          if (status.didJustFinish || progress >= 1) player.seekTo(0);
          player.play();
        }}
        hitSlop={6}
      >
        {status.playing ? <Pause size={18} color={tint} /> : <Play size={18} color={tint} />}
      </Pressable>

      <View className="h-6 flex-1 flex-row items-center gap-[3px]">
        {BARS.map((height, index) => (
          <View
            key={index}
            className={`flex-1 rounded-full ${index / BARS.length <= progress ? lit : dim}`}
            style={{ height: `${height * 100}%` }}
          />
        ))}
      </View>

      <Text className={`font-sans text-2xs ${mine ? 'text-ink-300' : 'text-ink-500'}`}>
        {clock(status.playing || progress > 0 ? status.currentTime * 1000 : total)}
      </Text>
    </View>
  );
}
