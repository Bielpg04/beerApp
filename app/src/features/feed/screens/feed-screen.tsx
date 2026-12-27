import { router } from 'expo-router';
import { useMemo, type ReactNode } from 'react';
import { ActivityIndicator, FlatList, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useTranslation } from '@/shared/i18n';
import { useTheme } from '@/shared/theme';
import { Button, EmptyState, underHeader } from '@/shared/ui';

import { useFeed, useTaggedPosts } from '../api/feed';
import { PostCard } from '../components/post-card';
import { ReactionsWithList } from '../components/reactions-sheet';
import type { FeedPost } from '../types';

/** The friends feed: infinite list with pull-to-refresh; `headerRight` goes above it (e.g. the bell). */
export function FeedScreen({ headerRight }: { headerRight?: ReactNode } = {}) {
  const { t } = useTranslation();
  return (
    <PostList
      query={useFeed()}
      header={headerRight}
      empty={
        <EmptyState emoji="🍻" title={t('feed.empty.title')} message={t('feed.empty.message')}>
          <Button title={t('feed.empty.findFriends')} onPress={() => router.push('/friends')} />
        </EmptyState>
      }
    />
  );
}

/** The posts I'm tagged in. */
export function TaggedPostsScreen() {
  const { t } = useTranslation();
  return (
    <PostList
      query={useTaggedPosts()}
      empty={<EmptyState emoji="🏷️" title={t('feed.tagged.empty')} />}
      safeTop={false}
    />
  );
}

type PostPages = ReturnType<typeof useFeed>;

/** An infinite list of post cards with pull-to-refresh and loading/error/empty states. */
function PostList({
  query: feed,
  empty,
  safeTop = true,
  header,
}: {
  query: PostPages;
  empty: ReactNode;
  safeTop?: boolean;
  header?: ReactNode;
}) {
  const { t } = useTranslation();
  const { colors, spacing } = useTheme();
  const posts = useMemo(() => feed.data?.pages.flat() ?? [], [feed.data]);

  if (feed.isError && posts.length === 0) {
    return (
      <EmptyState emoji="📡" title={t('common.connectionError')} message={t('common.connectionErrorHint')}>
        <Button title={t('common.retry')} onPress={() => void feed.refetch()} />
      </EmptyState>
    );
  }
  if (feed.isPending) return <EmptyState emoji="🍻" title={t('common.loading')} />;

  const top = header ? (
    <View style={{ flexDirection: 'row', justifyContent: 'flex-end', paddingHorizontal: spacing.lg }}>
      {header}
    </View>
  ) : null;

  if (posts.length === 0)
    return top ? (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top', 'left', 'right']}>
        {top}
        {empty}
      </SafeAreaView>
    ) : (
      <>{empty}</>
    );

  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: colors.background }}
      edges={safeTop ? ['top', 'left', 'right'] : ['left', 'right']}
    >
      {top}
      <FlatList
        {...(safeTop ? null : underHeader)}
        testID="feed-list"
        data={posts}
        keyExtractor={(post) => post.id}
        renderItem={({ item }) => <FeedItem post={item} />}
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

function FeedItem({ post }: { post: FeedPost }) {
  return (
    <PostCard
      post={post}
      footer={
        <ReactionsWithList postId={post.id} counts={post.reactionCounts} myReaction={post.myReaction} />
      }
    />
  );
}
