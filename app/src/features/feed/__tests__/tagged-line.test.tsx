import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import { i18n } from '@/shared/i18n';
import { supabase } from '@/shared/lib/supabase';

import { PostTags, TaggedLine, toFeedPost } from '..';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('@/shared/lib/supabase', () => ({ supabase: { rpc: jest.fn() } }));

const t = (key: string, options?: object) => i18n.t(key as never, options as never) as unknown as string;
const p = (id: string, name: string) => ({
  id,
  username: name.toLowerCase(),
  displayName: name,
  avatarPath: null,
});

beforeAll(() => i18n.changeLanguage('ca'));
beforeEach(() => jest.clearAllMocks());

it('says who was there and links to each person', async () => {
  await render(<TaggedLine people={[p('b', 'Bea'), p('c', 'Carles'), p('d', 'Dani')]} />);
  expect(screen.getByText(t('feed.tags.with'), { exact: false })).toBeOnTheScreen();
  expect(screen.getByText(`${t('feed.tags.and')} `, { exact: false })).toBeOnTheScreen();
  await fireEvent.press(screen.getByText('Carles'));
  expect(router.push).toHaveBeenCalledWith('/user/c');
});

it('renders nothing without tags', async () => {
  await render(<TaggedLine people={[]} />);
  expect(screen.toJSON()).toBeNull();
});

it('reads the tags of a feed row', () => {
  const post = toFeedPost({
    id: 'p',
    author_id: 'a',
    author_username: 'anna',
    author_display_name: null,
    author_avatar_path: null,
    beer_id: 'b',
    beer_name: 'X',
    beer_brand: 'X',
    beer_image_thumb_url: null,
    serving: 'tap',
    volume_ml: null,
    caption: null,
    consumed_at: '2026-11-28T10:00:00Z',
    created_at: '2026-11-28T10:00:00Z',
    is_retroactive: false,
    verification_level: 'unverified',
    photo_path: null,
    photo_thumb_path: null,
    photo_width: null,
    photo_height: null,
    reaction_counts: {},
    my_reaction: null,
    comment_count: 0,
    tagged: [{ id: 'b', username: 'bea', display_name: 'Bea', avatar_path: null }],
  });
  expect(post.tagged).toEqual([p('b', 'Bea')]);
});

it('loads the tags of a post on its own screen', async () => {
  (supabase.rpc as jest.Mock).mockResolvedValue({
    data: [{ id: 'b', username: 'bea', display_name: 'Bea', avatar_path: null }],
    error: null,
  });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  await render(
    <QueryClientProvider client={client}>
      <PostTags postId="p1" />
    </QueryClientProvider>,
  );
  expect(await screen.findByText('Bea')).toBeOnTheScreen();
  expect(supabase.rpc).toHaveBeenCalledWith('post_tags_of', { post_id: 'p1' });
});
