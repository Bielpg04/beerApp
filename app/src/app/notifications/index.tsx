import { Stack } from 'expo-router';

import { NotificationsScreen } from '@/features/notifications';
import { useTranslation } from '@/shared/i18n';

export default function NotificationsRoute() {
  const { t } = useTranslation();
  return (
    <>
      <Stack.Screen options={{ title: t('notifications.title') }} />
      <NotificationsScreen />
    </>
  );
}
