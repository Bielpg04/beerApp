import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';

import { i18n } from '@/shared/i18n';
import { supabase } from '@/shared/lib/supabase';

import {
  enablePush,
  notificationHref,
  NotificationSettingsScreen,
  NotificationsBell,
  NotificationsScreen,
} from '..';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('@/shared/lib/supabase', () => ({ supabase: { rpc: jest.fn() } }));
jest.mock('expo-notifications', () => ({
  getPermissionsAsync: jest.fn(),
  requestPermissionsAsync: jest.fn(),
  getExpoPushTokenAsync: jest.fn(),
  setNotificationHandler: jest.fn(),
  addNotificationResponseReceivedListener: jest.fn(() => ({ remove: jest.fn() })),
}));

const t = (key: string, options?: object) => i18n.t(key as never, options as never) as unknown as string;
const rpc = supabase.rpc as jest.Mock;
const perms = Notifications.getPermissionsAsync as jest.Mock;
const request = Notifications.requestPermissionsAsync as jest.Mock;
const token = Notifications.getExpoPushTokenAsync as jest.Mock;

const base = {
  actor_id: 'a1',
  actor_username: 'anna',
  actor_display_name: 'Anna',
  actor_avatar_path: null,
  post_id: null,
  beer_name: null,
  comment_id: null,
  achievement_code: null,
  created_at: '2026-12-05T10:00:00Z',
  read_at: null,
};
const items = [
  { ...base, id: 'n1', type: 'comment', post_id: 'p1', beer_name: 'Moritz', comment_id: 'c1' },
  { ...base, id: 'n2', type: 'friend_request', read_at: '2026-12-05T11:00:00Z' },
  {
    ...base,
    id: 'n3',
    type: 'achievement',
    actor_id: null,
    actor_username: null,
    actor_display_name: null,
    achievement_code: 'first_beer',
  },
];

async function renderUi(ui: React.ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  await render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

beforeAll(() => i18n.changeLanguage('ca'));
beforeEach(() => {
  jest.clearAllMocks();
  perms.mockResolvedValue({ status: 'undetermined' });
  rpc.mockImplementation(async (fn: string) => {
    if (fn === 'my_notifications') return { data: items, error: null };
    if (fn === 'unread_notifications') return { data: 2, error: null };
    if (fn === 'my_notification_preferences')
      return {
        data: [
          { type: 'reaction', push: true },
          { type: 'comment', push: false },
        ],
        error: null,
      };
    return { data: null, error: null };
  });
});

it('opens the right screen for each notification', () => {
  expect(notificationHref({ type: 'comment', post_id: 'p1', actor_id: 'a1' })).toBe('/post/p1');
  expect(notificationHref({ type: 'friend_request', post_id: null, actor_id: 'a1' })).toBe(
    '/friend-requests',
  );
  expect(notificationHref({ type: 'friend_accepted', post_id: null, actor_id: 'a1' })).toBe('/user/a1');
  expect(notificationHref({ type: 'achievement', post_id: null, actor_id: null })).toBe('/achievements');
});

it('lists my notifications as sentences', async () => {
  await renderUi(<NotificationsScreen />);
  expect(
    await screen.findByText(t('notifications.text.comment', { actor: 'Anna', beer: 'Moritz' })),
  ).toBeOnTheScreen();
  expect(screen.getByText(t('notifications.text.friend_request', { actor: 'Anna' }))).toBeOnTheScreen();
  expect(
    screen.getByText(t('notifications.text.achievement', { name: t('achievements.items.first_beer') })),
  ).toBeOnTheScreen();
});

it('marks one as read and opens it', async () => {
  await renderUi(<NotificationsScreen />);
  fireEvent.press(
    await screen.findByText(t('notifications.text.comment', { actor: 'Anna', beer: 'Moritz' })),
  );
  await waitFor(() => expect(rpc).toHaveBeenCalledWith('mark_notifications_read', { ids: ['n1'] }));
  expect(router.push).toHaveBeenCalledWith('/post/p1');
});

it('marks all as read', async () => {
  await renderUi(<NotificationsScreen />);
  fireEvent.press(await screen.findByText(t('notifications.markAllRead')));
  await waitFor(() => expect(rpc).toHaveBeenCalledWith('mark_notifications_read', { ids: null }));
});

it('the bell shows how many are unread and opens the list', async () => {
  await renderUi(<NotificationsBell />);
  expect(await screen.findByText('2')).toBeOnTheScreen();
  fireEvent.press(screen.getByLabelText(t('notifications.bellUnread', { count: 2 })));
  expect(router.push).toHaveBeenCalledWith('/notifications');
});

it('turns a type of push off', async () => {
  await renderUi(<NotificationSettingsScreen />);
  const comments = await screen.findByLabelText(t('notifications.types.comment'));
  expect(comments.props.value).toBe(false);
  fireEvent(screen.getByLabelText(t('notifications.types.reaction')), 'valueChange', false);
  await waitFor(() =>
    expect(rpc).toHaveBeenCalledWith('set_notification_preference', { type: 'reaction', push: false }),
  );
});

it('registers this device when I allow push', async () => {
  request.mockResolvedValue({ status: 'granted' });
  token.mockResolvedValue({ data: 'ExponentPushToken[abc]' });
  expect(await enablePush('es')).toBe('granted');
  expect(rpc).toHaveBeenCalledWith('register_push_token', {
    token: 'ExponentPushToken[abc]',
    platform: expect.any(String),
    language: 'es',
  });
});

it('registers nothing when I say no', async () => {
  request.mockResolvedValue({ status: 'denied' });
  expect(await enablePush('ca')).toBe('denied');
  expect(rpc).not.toHaveBeenCalledWith('register_push_token', expect.anything());
});
