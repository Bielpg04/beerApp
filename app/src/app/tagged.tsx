import { Stack } from 'expo-router';

import { TaggedPostsScreen } from '@/features/feed';
import { useTranslation } from '@/shared/i18n';

export default function TaggedRoute() {
  const { t } = useTranslation();
  return (
    <>
      <Stack.Screen options={{ title: t('feed.tagged.title') }} />
      <TaggedPostsScreen />
    </>
  );
}
