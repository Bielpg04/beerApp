import { router } from 'expo-router';

import { useSession } from '@/features/auth';
import { AdminLink } from '@/features/beers';
import { TaggedPostsLink } from '@/features/feed';
import { ProfilePostsGrid } from '@/features/posts';
import { ReportsAdminLink } from '@/features/moderation';
import { MyProfileScreen } from '@/features/profile';
import { BlockedUsersLink, FriendRequestsLink, FriendsLink } from '@/features/social';
import { useTranslation } from '@/shared/i18n';
import { Button } from '@/shared/ui';

export default function Profile() {
  const { userId } = useSession();
  const { t } = useTranslation();
  return (
    <MyProfileScreen
      actions={
        <>
          <FriendRequestsLink />
          <FriendsLink />
          <Button title={t('stats.open')} variant="secondary" onPress={() => router.push('/stats')} />
          <Button
            title={t('achievements.open')}
            variant="secondary"
            onPress={() => router.push('/achievements')}
          />
          <Button
            title={t('posts.history.title')}
            variant="secondary"
            onPress={() => router.push('/history')}
          />
          <TaggedPostsLink />
          <AdminLink />
          <ReportsAdminLink />
          <BlockedUsersLink />
        </>
      }
    >
      {userId ? <ProfilePostsGrid userId={userId} isMe /> : null}
    </MyProfileScreen>
  );
}
