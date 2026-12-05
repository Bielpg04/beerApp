import type { AppNotification } from '../types';

/** The screen a notification (or its push) opens. */
export function notificationHref(n: Pick<AppNotification, 'type' | 'post_id' | 'actor_id'>): string {
  if (n.post_id) return `/post/${n.post_id}`;
  if (n.type === 'friend_request') return '/friend-requests';
  if (n.type === 'achievement') return '/achievements';
  if (n.actor_id) return `/user/${n.actor_id}`;
  return '/notifications';
}
