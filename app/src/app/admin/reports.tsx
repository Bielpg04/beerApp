import { Stack } from 'expo-router';

import { ReportsScreen } from '@/features/moderation';
import { useTranslation } from '@/shared/i18n';

export default function ReportsRoute() {
  const { t } = useTranslation();
  return (
    <>
      <Stack.Screen options={{ title: t('moderation.admin.title') }} />
      <ReportsScreen />
    </>
  );
}
