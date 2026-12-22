import { router } from 'expo-router';

import { useTranslation } from '@/shared/i18n';
import { Button } from '@/shared/ui';

/** "Where I've been tagged" on my profile. */
export function TaggedPostsLink() {
  const { t } = useTranslation();
  return <Button title={t('feed.tagged.title')} variant="secondary" onPress={() => router.push('/tagged')} />;
}
