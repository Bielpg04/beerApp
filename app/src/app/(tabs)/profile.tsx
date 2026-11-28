import { useSession } from '@/features/auth';
import { AdminLink } from '@/features/beers';
import { TaggedPostsLink } from '@/features/feed';
import { ProfilePostsGrid } from '@/features/posts';
import { MyProfileScreen } from '@/features/profile';
import { BlockedUsersLink, FriendRequestsLink, FriendsLink } from '@/features/social';

export default function Profile() {
  const { userId } = useSession();
  return (
    <MyProfileScreen
      actions={
        <>
          <FriendRequestsLink />
          <FriendsLink />
          <TaggedPostsLink />
          <AdminLink />
          <BlockedUsersLink />
        </>
      }
    >
      {userId ? <ProfilePostsGrid userId={userId} isMe /> : null}
    </MyProfileScreen>
  );
}
