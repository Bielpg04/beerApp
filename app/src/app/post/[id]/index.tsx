import { router, useLocalSearchParams } from 'expo-router';

import { useSession } from '@/features/auth';
import { PostComments, PostReactions, PostTags } from '@/features/feed';
import { DeletePostButton, PostScreen } from '@/features/posts';
import { AuthorRow } from '@/features/profile';
import { useTranslation } from '@/shared/i18n';
import { Button } from '@/shared/ui';

export default function PostRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { userId } = useSession();
  const { t } = useTranslation();
  return (
    <PostScreen
      id={id}
      renderHeader={(post) => (
        <>
          <AuthorRow userId={post.authorId} />
          <PostTags postId={post.id} />
        </>
      )}
      renderActions={(post) => (
        <>
          <PostReactions postId={post.id} />
          {post.authorId === userId ? (
            <>
              <Button
                title={t('posts.edit.open')}
                variant="secondary"
                onPress={() => router.push(`/post/${post.id}/edit`)}
              />
              <DeletePostButton post={post} />
            </>
          ) : null}
          <PostComments postId={post.id} />
        </>
      )}
    />
  );
}
