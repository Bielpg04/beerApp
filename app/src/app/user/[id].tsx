import { Redirect, router, useLocalSearchParams } from 'expo-router';

import { useSession } from '@/features/auth';
import { ProfilePostsGrid } from '@/features/posts';
import { ReportButton } from '@/features/moderation';
import { ProfileScreen } from '@/features/profile';
import { BlockButton, FriendshipButton } from '@/features/social';
import { useTranslation } from '@/shared/i18n';
import { Button } from '@/shared/ui';

export default function UserRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { userId } = useSession();
  const { t } = useTranslation();
  if (id === userId) return <Redirect href="/profile" />;
  return (
    <ProfileScreen
      id={id}
      renderActions={(profile) => (
        <>
          <FriendshipButton
            userId={profile.id}
            username={profile.username}
            relationship={profile.relationship}
          />
          <BlockButton
            userId={profile.id}
            username={profile.username}
            blocked={profile.relationship === 'blocked'}
          />
          <ReportButton targetType="user" targetId={profile.id} />
        </>
      )}
      renderContent={(profile) => (
        <>
          <Button
            title={t('stats.open')}
            variant="secondary"
            onPress={() => router.push(`/stats?user=${profile.id}`)}
          />
          <Button
            title={t('achievements.open')}
            variant="secondary"
            onPress={() => router.push(`/achievements?user=${profile.id}`)}
          />
          <ProfilePostsGrid userId={profile.id} />
        </>
      )}
    />
  );
}
