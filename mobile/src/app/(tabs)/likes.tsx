import { Image } from 'expo-image';
import { ActivityIndicator, FlatList, View } from 'react-native';

import { Screen } from '@/components/ui/screen';
import { Txt } from '@/components/ui/text';
import { useLikesReceived } from '@/features/discovery/hooks';
import { sampled } from '@/theme/tokens';

export default function LikesScreen() {
  const { data: likes, isLoading, refetch, isRefetching } = useLikesReceived();

  if (isLoading) {
    return (
      <Screen>
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color={sampled.action} />
        </View>
      </Screen>
    );
  }

  return (
    <Screen edges={['top']}>
      <View className="px-5 pb-3 pt-2">
        <Txt variant="title" className="text-2xl">Likes you</Txt>
        <Txt variant="caption">Like them back to match instantly.</Txt>
      </View>

      <FlatList
        data={likes ?? []}
        keyExtractor={(l) => l.swiper.id}
        numColumns={2}
        onRefresh={() => void refetch()}
        refreshing={isRefetching}
        columnWrapperClassName="gap-3"
        contentContainerClassName="px-5 pb-6 gap-3"
        ListEmptyComponent={
          <View className="items-center gap-2 py-16">
            <Txt variant="title">No likes yet</Txt>
            <Txt variant="body" className="text-center">
              When someone likes you, they show up here.
            </Txt>
          </View>
        }
        renderItem={({ item }) => {
          const photo = item.swiper.profile?.photos[0]?.url;

          return (
            <View className="flex-1 overflow-hidden rounded-2xl bg-ink-100">
              {photo ? (
                <Image source={{ uri: photo }} style={{ aspectRatio: 3 / 4 }} contentFit="cover" />
              ) : (
                <View className="bg-ink-200" style={{ aspectRatio: 3 / 4 }} />
              )}

              <View className="gap-0.5 p-3">
                <Txt variant="label" className="text-ink-900">
                  {item.swiper.profile?.displayName ?? 'Someone'}
                </Txt>
                {item.action === 'SUPERLIKE' ? (
                  <Txt variant="caption" className="font-body-medium text-ink-900">
                    Superliked you
                  </Txt>
                ) : (
                  <Txt variant="caption">{item.swiper.profile?.city ?? ''}</Txt>
                )}
              </View>
            </View>
          );
        }}
      />
    </Screen>
  );
}
