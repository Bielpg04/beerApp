import { FlatList } from 'react-native';

import { useTranslation } from '@/shared/i18n';
import { useTheme } from '@/shared/theme';
import { Button, EmptyState, Text, underHeader } from '@/shared/ui';

import { useAchievements } from '../api/achievements';
import { AchievementTile } from '../components/achievement-tile';

/** Someone's achievements: unlocked first, then the locked ones with their progress. */
export function AchievementsScreen({ userId }: { userId: string }) {
  const { t } = useTranslation();
  const { colors, spacing } = useTheme();
  const list = useAchievements(userId);

  if (list.isError) {
    return (
      <EmptyState emoji="📡" title={t('common.connectionError')}>
        <Button title={t('common.retry')} onPress={() => void list.refetch()} />
      </EmptyState>
    );
  }
  if (list.isPending) return <EmptyState emoji="🏆" title={t('common.loading')} />;
  if (list.data.length === 0) return <EmptyState emoji="🔒" title={t('achievements.private')} />;

  const unlocked = list.data.filter((a) => a.unlocked_at !== null).length;
  return (
    <FlatList
      {...underHeader}
      style={{ backgroundColor: colors.background }}
      data={list.data}
      keyExtractor={(a) => a.code}
      contentContainerStyle={{ padding: spacing.lg, gap: spacing.md }}
      ListHeaderComponent={
        <Text variant="subtitle">
          {t('achievements.unlocked', { count: unlocked, total: list.data.length })}
        </Text>
      }
      renderItem={({ item }) => <AchievementTile achievement={item} />}
    />
  );
}
