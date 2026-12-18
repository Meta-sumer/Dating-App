import { Image } from 'expo-image';
import { View } from 'react-native';

import { resolveMediaUrl } from '@/lib/api';

export function Avatar({ url, size }: { url: string | null | undefined; size: number }) {
  if (!url) {
    return <View className="rounded-full bg-ink-200" style={{ width: size, height: size }} />;
  }

  return (
    <Image
      source={{ uri: resolveMediaUrl(url) }}
      style={{ width: size, height: size, borderRadius: size / 2 }}
      contentFit="cover"
      transition={150}
    />
  );
}
