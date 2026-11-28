import { router } from 'expo-router';
import { useMemo, type ReactNode } from 'react';
import { ActivityIndicator, FlatList } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useTranslation } from '@/shared/i18n';
import { useTheme } from '@/shared/theme';
import { Button, EmptyState } from '@/shared/ui';

import { useFeed } from '../api/feed';
import { PostCard } from '../components/post-card';
import type { FeedPost } from '../types';

export interface FeedScreenProps {
  /** The bar under each card (reactions), composed by the feature itself or a test. */
  renderFooter?: (post: FeedPost) => ReactNode;
}

/** The friends feed: infinite list with pull-to-refresh. */
export function FeedScreen({ renderFooter }: FeedScreenProps = {}) {
  const { t } = useTranslation();
  const { colors, spacing } = useTheme();
  const feed = useFeed();
  const posts = useMemo(() => feed.data?.pages.flat() ?? [], [feed.data]);

  if (feed.isError && posts.length === 0) {
    return (
      <EmptyState emoji="📡" title={t('common.connectionError')} message={t('common.connectionErrorHint')}>
        <Button title={t('common.retry')} onPress={() => void feed.refetch()} />
      </EmptyState>
    );
  }
  if (feed.isPending) return <EmptyState emoji="🍻" title={t('common.loading')} />;
  if (posts.length === 0) {
    return (
      <EmptyState emoji="🍻" title={t('feed.empty.title')} message={t('feed.empty.message')}>
        <Button title={t('feed.empty.findFriends')} onPress={() => router.push('/friends')} />
      </EmptyState>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top', 'left', 'right']}>
      <FlatList
        testID="feed-list"
        data={posts}
        keyExtractor={(post) => post.id}
        renderItem={({ item }) => <PostCard post={item} footer={renderFooter?.(item)} />}
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg }}
        onEndReachedThreshold={0.5}
        onEndReached={() => {
          if (feed.hasNextPage && !feed.isFetchingNextPage) void feed.fetchNextPage();
        }}
        onRefresh={() => void feed.refetch()}
        refreshing={feed.isRefetching && !feed.isFetchingNextPage}
        ListFooterComponent={feed.isFetchingNextPage ? <ActivityIndicator /> : undefined}
      />
    </SafeAreaView>
  );
}
