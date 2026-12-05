import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';

import { useTranslation } from '@/shared/i18n';
import { supabase } from '@/shared/lib/supabase';
import { useTheme } from '@/shared/theme';
import { Button, Sheet, Text } from '@/shared/ui';

import { toAuthor } from '../api/feed-post';
import type { Author } from '../types';

function usePostTags(postId: string) {
  return useQuery({
    queryKey: ['posts', 'tags', postId],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('post_tags_of', { post_id: postId });
      if (error) throw error;
      return (data ?? []).map(toAuthor);
    },
  });
}

function useAuthor(authorId: string) {
  return useQuery({
    queryKey: ['profile', authorId, 'summary'],
    queryFn: async (): Promise<Author | null> => {
      const { data, error } = await supabase
        .from('public_profiles')
        .select('id, username, display_name, avatar_path')
        .eq('id', authorId)
        .maybeSingle();
      if (error) throw error;
      return data?.id && data.username
        ? {
            id: data.id,
            username: data.username,
            displayName: data.display_name,
            avatarPath: data.avatar_path,
          }
        : null;
    },
  });
}

export interface MyTagProps {
  postId: string;
  authorId: string;
  userId: string;
  /** "I was there too": the route passes the button (posts), with the people to tag. */
  renderMeToo?: (people: Author[]) => ReactNode;
}

/** When I'm tagged in a post: "I was there too" and taking myself out. */
export function MyTag({ postId, authorId, userId, renderMeToo }: MyTagProps) {
  const { t } = useTranslation();
  const { spacing } = useTheme();
  const queryClient = useQueryClient();
  const tags = usePostTags(postId);
  const author = useAuthor(authorId);
  const [confirming, setConfirming] = useState(false);
  const remove = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.rpc('remove_my_tag', { post_id: postId });
      if (error) throw new Error(error.message);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['posts'] }),
  });

  if (!tags.data?.some((p) => p.id === userId)) return null;
  const people = [...(author.data ? [author.data] : []), ...tags.data.filter((p) => p.id !== userId)];

  return (
    <View style={{ gap: spacing.sm }}>
      {renderMeToo?.(people)}
      <Button title={t('feed.tagged.remove')} variant="ghost" onPress={() => setConfirming(true)} />
      {remove.isError ? <Text accessibilityRole="alert">{t('social.friendship.error')}</Text> : null}
      <Sheet visible={confirming} onClose={() => setConfirming(false)} title={t('feed.tagged.removeConfirm')}>
        <Button
          title={t('feed.tagged.removeYes')}
          variant="danger"
          loading={remove.isPending}
          onPress={() => remove.mutate(undefined, { onSettled: () => setConfirming(false) })}
        />
        <Button title={t('common.cancel')} variant="secondary" onPress={() => setConfirming(false)} />
      </Sheet>
    </View>
  );
}
