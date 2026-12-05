export const NOTIFICATION_TYPES = [
  'friend_request',
  'friend_accepted',
  'reaction',
  'comment',
  'reply',
  'tag',
  'achievement',
] as const;

export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export type AppNotification = {
  id: string;
  type: NotificationType;
  actor_id: string | null;
  actor_username: string | null;
  actor_display_name: string | null;
  actor_avatar_path: string | null;
  post_id: string | null;
  beer_name: string | null;
  comment_id: string | null;
  achievement_code: string | null;
  created_at: string;
  read_at: string | null;
};
