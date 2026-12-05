import { Stack, useLocalSearchParams } from 'expo-router';

import { AchievementsScreen } from '@/features/achievements';
import { useSession } from '@/features/auth';
import { useTranslation } from '@/shared/i18n';
import { Screen } from '@/shared/ui';

/** /achievements: mine; /achievements?user=<id>: someone else's (if I may see their stats). */
export default function AchievementsRoute() {
  const { user } = useLocalSearchParams<{ user?: string }>();
  const { userId } = useSession();
  const { t } = useTranslation();
  const id = user ?? userId;
  if (!id) return <Screen />;
  return (
    <>
      <Stack.Screen options={{ title: t('achievements.title') }} />
      <AchievementsScreen userId={id} />
    </>
  );
}
