import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { useTranslation } from '@/shared/i18n';
import { useTheme } from '@/shared/theme';
import { Text } from '@/shared/ui';

import { useReact } from '../api/reactions';
import { REACTION_EMOJI, REACTIONS, type ReactionType } from '../types';

export interface ReactionBarProps {
  postId: string;
  counts: Partial<Record<ReactionType, number>>;
  myReaction: ReactionType | null;
  /** Opens the list of who reacted. */
  onOpenList?: () => void;
}

type Shown = { my: ReactionType | null; counts: Partial<Record<ReactionType, number>> };

function applyReaction(shown: Shown, next: ReactionType | null): Shown {
  const counts = { ...shown.counts };
  if (shown.my) counts[shown.my] = Math.max((counts[shown.my] ?? 1) - 1, 0);
  if (next) counts[next] = (counts[next] ?? 0) + 1;
  return { my: next, counts };
}

/** 🍺 to cheer (tap) or pick another reaction (long press), updated before the server answers. */
export function ReactionBar({ postId, counts, myReaction, onOpenList }: ReactionBarProps) {
  const { t } = useTranslation();
  const { colors, radius, spacing } = useTheme();
  const react = useReact(postId);
  const [picking, setPicking] = useState(false);
  // The optimistic state only applies to the props it was made from; fresh props win.
  const sig = JSON.stringify([myReaction, counts]);
  const [override, setOverride] = useState<(Shown & { sig: string }) | null>(null);
  const [failed, setFailed] = useState(false);
  const shown: Shown = override && override.sig === sig ? override : { my: myReaction, counts };
  const total = Object.values(shown.counts).reduce((sum, n) => sum + (n ?? 0), 0);

  const choose = (next: ReactionType | null) => {
    setPicking(false);
    setFailed(false);
    setOverride({ ...applyReaction(shown, next), sig });
    react.mutate(next, {
      onError: () => {
        setOverride(null);
        setFailed(true);
      },
    });
  };

  return (
    <View style={{ gap: spacing.xs }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
        <Pressable
          testID="reaction-main"
          accessibilityRole="button"
          accessibilityLabel={t(`feed.reactions.${shown.my ?? 'cheers'}`)}
          accessibilityState={{ selected: shown.my !== null }}
          onPress={() => choose(shown.my ? null : 'cheers')}
          onLongPress={() => setPicking(true)}
          hitSlop={8}
          style={{
            paddingHorizontal: spacing.sm,
            paddingVertical: 4,
            borderRadius: radius.full,
            backgroundColor: shown.my ? colors.primary + '33' : 'transparent',
          }}
        >
          <Text>{REACTION_EMOJI[shown.my ?? 'cheers']}</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('feed.reactions.who', { count: total })}
          onPress={onOpenList}
          hitSlop={8}
        >
          <Text muted>{total}</Text>
        </Pressable>
      </View>
      {picking ? (
        <View style={{ flexDirection: 'row', gap: spacing.sm }}>
          {REACTIONS.map((type) => (
            <Pressable
              key={type}
              accessibilityRole="button"
              accessibilityLabel={t(`feed.reactions.${type}`)}
              accessibilityState={{ selected: shown.my === type }}
              onPress={() => choose(type)}
              style={{ padding: 6, borderRadius: radius.full, backgroundColor: colors.surfaceAlt }}
            >
              <Text>{REACTION_EMOJI[type]}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
      {failed ? (
        <Text variant="caption" accessibilityRole="alert">
          {t('feed.reactions.error')}
        </Text>
      ) : null}
    </View>
  );
}
