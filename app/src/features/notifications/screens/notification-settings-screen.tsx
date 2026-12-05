import { Switch, View } from 'react-native';

import { useTranslation } from '@/shared/i18n';
import { useTheme } from '@/shared/theme';
import { Card, EmptyState, Screen, Text } from '@/shared/ui';

import { useNotificationPreferences, useSetNotificationPreference } from '../api/notifications';
import { PushPrompt } from '../components/push-prompt';
import { NOTIFICATION_TYPES } from '../types';

/** Which notification types also come as a push. */
export function NotificationSettingsScreen() {
  const { t } = useTranslation();
  const { colors, spacing } = useTheme();
  const preferences = useNotificationPreferences();
  const setPreference = useSetNotificationPreference();

  if (preferences.isPending) return <EmptyState emoji="🔔" title={t('common.loading')} />;
  const push = (type: string) => preferences.data?.find((p) => p.type === type)?.push ?? true;

  return (
    <Screen scroll>
      <View style={{ gap: spacing.md }}>
        <PushPrompt showEnabled />
        <Text muted>{t('notifications.settings.hint')}</Text>
        <Card>
          {NOTIFICATION_TYPES.map((type) => (
            <View
              key={type}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                paddingVertical: spacing.xs,
              }}
            >
              <Text>{t(`notifications.types.${type}`)}</Text>
              <Switch
                accessibilityLabel={t(`notifications.types.${type}`)}
                value={push(type)}
                trackColor={{ true: colors.primary }}
                onValueChange={(value) => setPreference.mutate({ type, push: value })}
              />
            </View>
          ))}
        </Card>
      </View>
    </Screen>
  );
}
