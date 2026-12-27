import { useMemo, useState, type ReactNode } from 'react';
import { Keyboard, Pressable, View } from 'react-native';

import { useTranslation } from '@/shared/i18n';
import { useTheme } from '@/shared/theme';
import { Button, Input, Sheet, Text, useShowEndOnFocus } from '@/shared/ui';

import { useAddComment, useComments, useDeleteComment, type Comment } from '../api/comments';
import { relativeTime } from '../lib/relative-time';
import { AuthorLine } from './author-line';

const MAX_LENGTH = 500;

/** The comments of a post: list with one level of replies, a field to write, and delete. */
export function PostComments({
  postId,
  renderCommentActions,
}: {
  postId: string;
  /** Extra actions under each comment (e.g. report), composed by the route. */
  renderCommentActions?: (comment: Comment) => ReactNode;
}) {
  const { t } = useTranslation();
  const { spacing } = useTheme();
  const comments = useComments(postId);
  const add = useAddComment(postId);
  const remove = useDeleteComment(postId);
  const showEnd = useShowEndOnFocus();
  const [text, setText] = useState('');
  const [replyTo, setReplyTo] = useState<Comment | null>(null);
  const [deleting, setDeleting] = useState<Comment | null>(null);

  const { roots, replies } = useMemo(() => {
    const all = comments.data ?? [];
    const byParent = new Map<string, Comment[]>();
    for (const c of all) {
      if (c.parentId) byParent.set(c.parentId, [...(byParent.get(c.parentId) ?? []), c]);
    }
    return { roots: all.filter((c) => !c.parentId), replies: byParent };
  }, [comments.data]);

  const body = text.trim();
  const send = () =>
    add.mutate(
      { body, parentId: replyTo?.id ?? null },
      {
        onSuccess: () => {
          setText('');
          setReplyTo(null);
          Keyboard.dismiss();
        },
      },
    );

  return (
    <View style={{ gap: spacing.md }}>
      <Text variant="subtitle" accessibilityRole="header">
        {t('feed.comments.title')}
      </Text>
      {comments.isError ? (
        <Button title={t('common.retry')} variant="secondary" onPress={() => void comments.refetch()} />
      ) : null}
      {comments.data?.length === 0 ? <Text muted>{t('feed.comments.empty')}</Text> : null}

      {roots.map((root) => (
        <View key={root.id} style={{ gap: spacing.sm }}>
          <CommentView
            comment={root}
            onReply={() => setReplyTo(root)}
            onDelete={() => setDeleting(root)}
            actions={renderCommentActions?.(root)}
          />
          <View testID={`replies-${root.id}`} style={{ marginLeft: spacing.xl, gap: spacing.sm }}>
            {(replies.get(root.id) ?? []).map((reply) => (
              <CommentView
                key={reply.id}
                comment={reply}
                onDelete={() => setDeleting(reply)}
                actions={renderCommentActions?.(reply)}
              />
            ))}
          </View>
        </View>
      ))}

      {replyTo ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
          <Text variant="caption" muted style={{ flex: 1 }}>
            {t('feed.comments.replyingTo', { name: replyTo.author.displayName ?? replyTo.author.username })}
          </Text>
          <Button title={t('common.cancel')} variant="ghost" onPress={() => setReplyTo(null)} />
        </View>
      ) : null}
      <Input
        accessibilityLabel={t('feed.comments.placeholder')}
        placeholder={t('feed.comments.placeholder')}
        value={text}
        onChangeText={setText}
        onFocus={showEnd}
        maxLength={MAX_LENGTH}
        multiline
      />
      {add.isError ? <Text accessibilityRole="alert">{t('feed.comments.error')}</Text> : null}
      <Button
        title={t('feed.comments.send')}
        disabled={body.length === 0}
        loading={add.isPending}
        onPress={send}
      />

      <Sheet
        visible={deleting !== null}
        onClose={() => setDeleting(null)}
        title={t('feed.comments.deleteConfirm')}
      >
        <Button
          title={t('feed.comments.deleteYes')}
          variant="danger"
          loading={remove.isPending}
          onPress={() => deleting && remove.mutate(deleting.id, { onSettled: () => setDeleting(null) })}
        />
        <Button title={t('common.cancel')} variant="secondary" onPress={() => setDeleting(null)} />
      </Sheet>
    </View>
  );
}

function CommentView({
  comment,
  onReply,
  onDelete,
  actions,
}: {
  comment: Comment;
  onReply?: () => void;
  onDelete: () => void;
  actions?: ReactNode;
}) {
  const { t, i18n } = useTranslation();
  const { spacing } = useTheme();
  return (
    <View style={{ gap: spacing.xs }}>
      <AuthorLine
        author={comment.author}
        size={28}
        right={
          <Text variant="caption" muted>
            {relativeTime(comment.createdAt, new Date(), t, i18n.language)}
          </Text>
        }
      />
      <Text>{comment.body}</Text>
      <View style={{ flexDirection: 'row', gap: spacing.lg }}>
        {onReply ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('feed.comments.reply')}
            onPress={onReply}
            hitSlop={8}
          >
            <Text variant="caption" muted>
              {t('feed.comments.reply')}
            </Text>
          </Pressable>
        ) : null}
        {comment.canDelete ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('feed.comments.delete')}
            onPress={onDelete}
            hitSlop={8}
          >
            <Text variant="caption" muted>
              {t('feed.comments.delete')}
            </Text>
          </Pressable>
        ) : null}
        {actions}
      </View>
    </View>
  );
}
