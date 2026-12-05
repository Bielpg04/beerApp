import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { supabase } from '@/shared/lib/supabase';

import { feedKey } from './feed';
import type { Author, ReactionType } from '../types';

export const reactionsKey = (postId: string) => ['reactions', postId] as const;

/** Sets my reaction (null removes it); refreshes the feed and this post's reactions. */
export function useReact(postId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (type: ReactionType | null) => {
      const { error } = await supabase.rpc('react', { post_id: postId, type: type as string });
      if (error) throw new Error(error.message);
    },
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: feedKey }),
        queryClient.invalidateQueries({ queryKey: reactionsKey(postId) }),
      ]),
  });
}

export type Reactor = Author & { type: ReactionType };

/** Who reacted to a post and how. */
export function usePostReactions(postId: string, enabled = true) {
  return useQuery({
    queryKey: [...reactionsKey(postId), 'list'],
    enabled,
    queryFn: async (): Promise<Reactor[]> => {
      const { data, error } = await supabase.rpc('post_reactions', { post_id: postId });
      if (error) throw error;
      return (data ?? []).map((row) => ({
        id: row.id,
        username: row.username,
        displayName: row.display_name,
        avatarPath: row.avatar_path,
        type: row.type as ReactionType,
      }));
    },
  });
}

/** Counts by type and my reaction, for the post screen. */
export function useReactionSummary(postId: string) {
  return useQuery({
    queryKey: [...reactionsKey(postId), 'summary'],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('post_reaction_summary', { post_id: postId });
      if (error) throw error;
      const row = data?.[0];
      return {
        counts: (row?.reaction_counts ?? {}) as Partial<Record<ReactionType, number>>,
        myReaction: (row?.my_reaction ?? null) as ReactionType | null,
      };
    },
  });
}
