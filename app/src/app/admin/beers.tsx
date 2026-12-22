import { Stack } from 'expo-router';

import { PendingBeersScreen } from '@/features/beers';
import { useTranslation } from '@/shared/i18n';

export default function AdminBeersRoute() {
  const { t } = useTranslation();
  return (
    <>
      <Stack.Screen options={{ title: t('beers.review.title') }} />
      <PendingBeersScreen />
    </>
  );
}
