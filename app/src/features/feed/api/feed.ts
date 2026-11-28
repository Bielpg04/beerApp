import { useInfiniteQuery } from '@tanstack/react-query';

import { supabase } from '@/shared/lib/supabase';

import type { FeedPost } from '../types';
import { toFeedPost, type FeedPostRow } from './feed-post';

export const FEED_PAGE_SIZE = 20;
/** Under ['posts'], so publishing, editing, deleting, friendships and blocks refresh the feed. */
export const feedKey = ['posts', 'feed'] as const;

type Cursor = { createdAt: string; id: string };

type PostSource = 'get_feed' | 'my_tagged_posts';

async function fetchPage(source: PostSource, cursor: Cursor | null): Promise<FeedPost[]> {
  const args = cursor
    ? { max: FEED_PAGE_SIZE, before_created_at: cursor.createdAt, before_id: cursor.id }
    : { max: FEED_PAGE_SIZE };
  const { data, error } = await supabase.rpc(source, args);
  if (error) throw error;
  return ((data ?? []) as FeedPostRow[]).map(toFeedPost);
}

/** My friends' feed, 20 posts per page, newest first. */
export function useFeed() {
  return usePostPages(feedKey, 'get_feed');
}

export const taggedPostsKey = ['posts', 'tagged'] as const;

/** The posts I'm tagged in, same pages as the feed. */
export function useTaggedPosts() {
  return usePostPages(taggedPostsKey, 'my_tagged_posts');
}

function usePostPages(key: readonly string[], source: PostSource) {
  return useInfiniteQuery({
    queryKey: key,
    initialPageParam: null as Cursor | null,
    queryFn: ({ pageParam }) => fetchPage(source, pageParam),
    getNextPageParam: (page) => {
      const last = page.at(-1);
      return page.length === FEED_PAGE_SIZE && last ? { createdAt: last.createdAt, id: last.id } : undefined;
    },
  });
}
