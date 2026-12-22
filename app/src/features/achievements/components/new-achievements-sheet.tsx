import { View } from 'react-native';

import { useTranslation } from '@/shared/i18n';
import { useTheme } from '@/shared/theme';
import { Button, Sheet, Text } from '@/shared/ui';

import { useMarkAchievementsSeen, useUnseenAchievements } from '../api/achievements';

/** "New achievement!" whenever I have unlocked some I haven't seen; closing marks them as seen. */
export function NewAchievementsSheet() {
  const { t } = useTranslation();
  const { spacing } = useTheme();
  const unseen = useUnseenAchievements();
  const markSeen = useMarkAchievementsSeen();
  const items = unseen.data ?? [];
  const close = () => markSeen.mutate();

  return (
    <Sheet visible={items.length > 0} onClose={close} title={t('achievements.new', { count: items.length })}>
      {items.map((a) => (
        <View key={a.code} style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
          <Text style={{ fontSize: 36, lineHeight: 44 }}>{a.icon}</Text>
          <Text variant="label">{t(`achievements.items.${a.code}` as 'achievements.items.first_beer')}</Text>
        </View>
      ))}
      <Button title={t('achievements.newClose')} onPress={close} />
    </Sheet>
  );
}
