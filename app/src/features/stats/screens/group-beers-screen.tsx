import { router } from 'expo-router';
import { Pressable } from 'react-native';

import { useTranslation } from '@/shared/i18n';
import { useTheme } from '@/shared/theme';
import { EmptyState, Screen, Text } from '@/shared/ui';

import { useGroupBeers } from '../api/stats';
import { Bar } from '../components/bar';

/** The beers of a country, brewery or style, ticking the ones drunk. */
export function GroupBeersScreen({
  userId,
  dimension,
  groupKey,
  label,
}: {
  userId: string;
  dimension: 'country' | 'brewery' | 'style';
  groupKey: string;
  label: string;
}) {
  const { t } = useTranslation();
  const { spacing } = useTheme();
  const beers = useGroupBeers(userId, dimension, groupKey);
  if (beers.isPending) return <EmptyState emoji="📊" title={t('common.loading')} />;
  const list = beers.data ?? [];
  const drunk = list.filter((b) => b.drunk).length;

  return (
    <Screen scroll>
      <Text variant="title" accessibilityRole="header">
        {label}
      </Text>
      <Text muted>{t('stats.group.progress', { drunk, total: list.length })}</Text>
      <Bar value={list.length ? drunk / list.length : 0} />
      {list.map((b) => (
        <Pressable
          key={b.id}
          accessibilityRole="link"
          accessibilityLabel={t(b.drunk ? 'stats.group.drunk' : 'stats.group.notYet', { name: b.name })}
          onPress={() => router.push(`/beer/${b.id}`)}
          style={{ flexDirection: 'row', gap: spacing.sm }}
        >
          <Text>{b.drunk ? '✅' : '⬜'}</Text>
          <Text>{b.name}</Text>
        </Pressable>
      ))}
    </Screen>
  );
}
