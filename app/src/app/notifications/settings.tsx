import { Stack } from 'expo-router';

import { NotificationSettingsScreen } from '@/features/notifications';
import { useTranslation } from '@/shared/i18n';

export default function NotificationSettingsRoute() {
  const { t } = useTranslation();
  return (
    <>
      <Stack.Screen options={{ title: t('notifications.settings.title') }} />
      <NotificationSettingsScreen />
    </>
  );
}
