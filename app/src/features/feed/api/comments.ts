import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { supabase } from '@/shared/lib/supabase';

import { feedKey } from './feed';
import type { Author } from '../types';

export const commentsKey = (postId: string) => ['comments', postId] as const;

export type Comment = {
  id: string;
  parentId: string | null;
  author: Author;
  body: string;
  createdAt: string;
  canDelete: boolean;
};

export function useComments(postId: string) {
  return useQuery({
    queryKey: commentsKey(postId),
    queryFn: async (): Promise<Comment[]> => {
      const { data, error } = await supabase.rpc('post_comments', { post_id: postId });
      if (error) throw error;
      return (data ?? []).map((row) => ({
        id: row.id,
        parentId: row.parent_id,
        author: {
          id: row.author_id,
          username: row.username,
          displayName: row.display_name,
          avatarPath: row.avatar_path,
        },
        body: row.body,
        createdAt: row.created_at,
        canDelete: row.can_delete,
      }));
    },
  });
}

function useRefresh(postId: string) {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: commentsKey(postId) }),
      queryClient.invalidateQueries({ queryKey: feedKey }),
    ]);
}

export function useAddComment(postId: string) {
  const refresh = useRefresh(postId);
  return useMutation({
    mutationFn: async ({ body, parentId }: { body: string; parentId: string | null }) => {
      const args = parentId ? { post_id: postId, body, parent_id: parentId } : { post_id: postId, body };
      const { error } = await supabase.rpc('add_comment', args);
      if (error) throw new Error(error.message);
    },
    onSuccess: refresh,
  });
}

export function useDeleteComment(postId: string) {
  const refresh = useRefresh(postId);
  return useMutation({
    mutationFn: async (commentId: string) => {
      const { error } = await supabase.rpc('delete_comment', { comment_id: commentId });
      if (error) throw new Error(error.message);
    },
    onSettled: refresh,
  });
}
