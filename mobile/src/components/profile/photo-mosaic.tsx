import { View } from 'react-native';

import { MediaTile } from '@/components/profile/media-tile';
import type { Photo } from '@/types/api';

type Pic = Pick<Photo, 'id' | 'url' | 'kind' | 'thumbnailUrl'>;

/**
 * Photo grid below the hero card (Figma 1052:4852-4860): pairs of half-width tiles
 * with an occasional full-width one between them, all 160 tall with a 16 radius.
 *
 * The design puts a video in the full-width slot. Which tile actually holds one
 * depends on the order the person arranged their media in, so any tile renders
 * either — the full-width slot is a rhythm, not a video slot.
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
            <MediaTile key={p.id} media={p} height={160} />
          ))}
          {/* A trailing odd photo would otherwise stretch to full width and break
              the two-up rhythm, so it keeps its half and leaves a gap. */}
          {!row.full && row.items.length === 1 ? <View className="flex-1" /> : null}
        </View>
      ))}
    </View>
  );
}
