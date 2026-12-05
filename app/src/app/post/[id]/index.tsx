import { router, useLocalSearchParams } from 'expo-router';

import { useSession } from '@/features/auth';
import { MyTag, PostComments, PostReactions, PostTags } from '@/features/feed';
import { ReportButton } from '@/features/moderation';
import { DeletePostButton, MeTooButton, PostScreen } from '@/features/posts';
import { AuthorRow } from '@/features/profile';
import { HelpMenuCard } from '@/features/venues';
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
          {userId ? (
            <MyTag
              postId={post.id}
              authorId={post.authorId}
              userId={userId}
              renderMeToo={(people) => <MeTooButton consumedAt={post.consumedAt} people={people} />}
            />
          ) : null}
          {post.authorId === userId && post.venue ? (
            <HelpMenuCard
              createdAt={post.createdAt}
              postId={post.id}
              venueId={post.venue.id}
              venueName={post.venue.name}
              beerId={post.beer.id}
              beerName={post.beer.name}
              serving={post.serving}
            />
          ) : null}
          {post.authorId === userId ? (
            <>
              <Button
                title={t('posts.edit.open')}
                variant="secondary"
                onPress={() => router.push(`/post/${post.id}/edit`)}
              />
              <DeletePostButton post={post} />
            </>
          ) : (
            <ReportButton targetType="post" targetId={post.id} />
          )}
          <PostComments
            postId={post.id}
            renderCommentActions={(comment) =>
              comment.author.id !== userId ? (
                <ReportButton targetType="comment" targetId={comment.id} compact />
              ) : null
            }
          />
        </>
      )}
    />
  );
}
