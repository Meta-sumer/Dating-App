import { Image } from 'expo-image';
import { View } from 'react-native';

import type { Photo } from '@/types/api';

type Pic = Pick<Photo, 'id' | 'url'>;

/**
 * Photo grid below the hero card (Figma 1052:4852-4860): pairs of half-width tiles
 * with an occasional full-width one between them, all 160 tall with a 16 radius.
 *
 * The design puts a video in the full-width slot. There is no video anywhere in the
 * API — `Photo` is the only media model — so that slot takes a photo instead.
 */
export function PhotoMosaic({ photos }: { photos: Pic[] }) {
  if (photos.length === 0) return null;

  // Repeating rhythm: two side by side, then one full width.
  const rows: { full: boolean; items: Pic[] }[] = [];
  let i = 0;
  let rowIndex = 0;

  while (i < photos.length) {
    const full = rowIndex % 3 === 2;
    const take = full ? 1 : 2;
    rows.push({ full, items: photos.slice(i, i + take) });
    i += take;
    rowIndex += 1;
  }

  return (
    <View className="gap-1.5">
      {rows.map((row, r) => (
        <View key={row.items[0]?.id ?? r} className="flex-row items-center gap-2">
          {row.items.map((p) => (
            <Image
              key={p.id}
              source={{ uri: p.url }}
              style={{ flex: 1, height: 160, borderRadius: 16 }}
              contentFit="cover"
              transition={200}
            />
          ))}
          {/* A trailing odd photo would otherwise stretch to full width and break
              the two-up rhythm, so it keeps its half and leaves a gap. */}
          {!row.full && row.items.length === 1 ? <View className="flex-1" /> : null}
        </View>
      ))}
    </View>
  );
}
