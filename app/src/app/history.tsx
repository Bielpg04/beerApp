import { Stack } from 'expo-router';

import { HistoryScreen } from '@/features/posts';
import { useTranslation } from '@/shared/i18n';

export default function HistoryRoute() {
  const { t } = useTranslation();
  return (
    <>
      <Stack.Screen options={{ title: t('posts.history.title') }} />
      <HistoryScreen />
    </>
  );
}
