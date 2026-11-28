import { useSession } from '@/features/auth';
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
          <BlockedUsersLink />
        </>
      }
    >
      {userId ? <ProfilePostsGrid userId={userId} isMe /> : null}
    </MyProfileScreen>
  );
}
