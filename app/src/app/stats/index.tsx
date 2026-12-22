import { Stack, useLocalSearchParams } from 'expo-router';

import { useSession } from '@/features/auth';
import { StatsScreen } from '@/features/stats';
import { VisitedVenuesMap } from '@/features/venues';
import { useTranslation } from '@/shared/i18n';
import { Screen } from '@/shared/ui';

/** /stats: mine; /stats?user=<id>: someone else's (what I may see). */
export default function StatsRoute() {
  const { user } = useLocalSearchParams<{ user?: string }>();
  const { userId } = useSession();
  const { t } = useTranslation();
  const id = user ?? userId;
  if (!id) return <Screen />;
  return (
    <>
      <Stack.Screen options={{ title: t('stats.title') }} />
      <StatsScreen userId={id} renderMap={(venues) => <VisitedVenuesMap venues={venues} />} />
    </>
  );
}
