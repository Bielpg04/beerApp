import { View } from 'react-native';

import { useTranslation } from '@/shared/i18n';
import { useTheme } from '@/shared/theme';
import { Card, ProgressBar, Text } from '@/shared/ui';

import type { Achievement } from '../api/achievements';

/** One achievement: in colour when unlocked, greyed with its progress when not. */
export function AchievementTile({ achievement: a }: { achievement: Achievement }) {
  const { t, i18n } = useTranslation();
  const { spacing } = useTheme();
  const unlocked = a.unlocked_at !== null;
  return (
    <Card>
      <View style={{ flexDirection: 'row', gap: spacing.md, alignItems: 'center' }}>
        <Text style={{ fontSize: 36, lineHeight: 44, opacity: unlocked ? 1 : 0.3 }}>{a.icon}</Text>
        <View style={{ flex: 1, gap: spacing.xs }}>
          <Text variant="label">{t(`achievements.items.${a.code}` as 'achievements.items.first_beer')}</Text>
          <Text variant="caption" muted>
            {t(`achievements.metric.${a.metric}` as 'achievements.metric.posts', { count: a.threshold })}
          </Text>
          {a.prestige ? (
            <Text variant="caption" muted>
              {t('achievements.verifiedOnly')}
            </Text>
          ) : null}
          {unlocked ? (
            <Text variant="caption" muted>
              {t('achievements.unlockedOn', {
                date: new Date(a.unlocked_at!).toLocaleDateString(i18n.language),
              })}
            </Text>
          ) : (
            <View style={{ gap: spacing.xs }}>
              <ProgressBar value={a.value / a.threshold} />
              <Text variant="caption" muted>
                {t('achievements.progress', { value: a.value, threshold: a.threshold })}
              </Text>
            </View>
          )}
        </View>
      </View>
    </Card>
  );
}
