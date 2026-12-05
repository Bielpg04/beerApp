import { FeedScreen } from '@/features/feed';
import { NotificationsBell } from '@/features/notifications';

export default function Feed() {
  return <FeedScreen headerRight={<NotificationsBell />} />;
}
