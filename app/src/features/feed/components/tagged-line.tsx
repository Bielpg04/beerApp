import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { Fragment } from 'react';

import { useTranslation } from '@/shared/i18n';
import { supabase } from '@/shared/lib/supabase';
import { Text } from '@/shared/ui';

import { toAuthor } from '../api/feed-post';
import type { Author } from '../types';

/** "with Bea, Carles and Dani", each name opening the profile. */
export function TaggedLine({ people }: { people: Author[] }) {
  const { t } = useTranslation();
  if (people.length === 0) return null;
  return (
    <Text muted>
      {`${t('feed.tags.with')} `}
      {people.map((person, i) => (
        <Fragment key={person.id}>
          {i > 0 ? (i === people.length - 1 ? ` ${t('feed.tags.and')} ` : ', ') : null}
          <Text variant="label" accessibilityRole="link" onPress={() => router.push(`/user/${person.id}`)}>
            {person.displayName ?? person.username}
          </Text>
        </Fragment>
      ))}
    </Text>
  );
}

/** The tags of a post on its own screen. */
export function PostTags({ postId }: { postId: string }) {
  const tags = useQuery({
    queryKey: ['posts', 'tags', postId],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('post_tags_of', { post_id: postId });
      if (error) throw error;
      return (data ?? []).map(toAuthor);
    },
  });
  return <TaggedLine people={tags.data ?? []} />;
}
