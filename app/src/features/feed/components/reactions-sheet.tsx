import { useState } from 'react';

import { useTranslation } from '@/shared/i18n';
import { Sheet, Text } from '@/shared/ui';

import { usePostReactions, useReactionSummary } from '../api/reactions';
import { REACTION_EMOJI } from '../types';
import { AuthorLine } from './author-line';
import { ReactionBar } from './reaction-bar';

/** Who reacted to a post, and how. */
export function ReactionsSheet({
  postId,
  visible,
  onClose,
}: {
  postId: string;
  visible: boolean;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const reactors = usePostReactions(postId, visible);
  return (
    <Sheet visible={visible} onClose={onClose} title={t('feed.reactions.title')}>
      {reactors.data?.length === 0 ? <Text muted>{t('feed.reactions.empty')}</Text> : null}
      {reactors.data?.map((person) => (
        <AuthorLine
          key={person.id}
          author={person}
          onNavigate={onClose}
          right={<Text>{REACTION_EMOJI[person.type]}</Text>}
        />
      ))}
    </Sheet>
  );
}

/** The reaction bar with the list of who reacted, for any screen showing one post. */
export function ReactionsWithList({
  postId,
  counts,
  myReaction,
}: Pick<Parameters<typeof ReactionBar>[0], 'postId' | 'counts' | 'myReaction'>) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <ReactionBar postId={postId} counts={counts} myReaction={myReaction} onOpenList={() => setOpen(true)} />
      <ReactionsSheet postId={postId} visible={open} onClose={() => setOpen(false)} />
    </>
  );
}

/** Reactions of a post on its own screen (loads the counts itself). */
export function PostReactions({ postId }: { postId: string }) {
  const summary = useReactionSummary(postId);
  if (!summary.data) return null;
  return (
    <ReactionsWithList postId={postId} counts={summary.data.counts} myReaction={summary.data.myReaction} />
  );
}
