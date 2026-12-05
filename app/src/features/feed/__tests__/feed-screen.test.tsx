import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';
import { Text } from 'react-native';

import { i18n } from '@/shared/i18n';
import { supabase } from '@/shared/lib/supabase';

import { FeedScreen, type FeedPostRow } from '..';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('@/shared/lib/supabase', () => ({
  supabase: {
    rpc: jest.fn(),
    storage: {
      from: () => ({
        createSignedUrl: async () => ({ data: { signedUrl: 'https://signed' }, error: null }),
        getPublicUrl: (p: string) => ({ data: { publicUrl: `https://cdn/${p}` } }),
      }),
    },
  },
}));

const t = (key: string, options?: object) => i18n.t(key as never, options as never) as unknown as string;
const rpc = supabase.rpc as jest.Mock;

function row(n: number): FeedPostRow {
  const at = new Date(Date.UTC(2026, 10, 28, 12) - n * 60_000).toISOString();
  return {
    id: `p${n}`,
    author_id: 'user-b',
    author_username: 'bea',
    author_display_name: 'Bea',
    author_avatar_path: null,
    beer_id: 'beer',
    beer_name: `Beer ${n}`,
    beer_brand: 'Brand',
    beer_image_thumb_url: null,
    serving: 'tap',
    volume_ml: null,
    caption: null,
    consumed_at: at,
    created_at: at,
    is_retroactive: false,
    verification_level: 'unverified',
    photo_path: null,
    photo_thumb_path: null,
    photo_width: null,
    photo_height: null,
    reaction_counts: {},
    my_reaction: null,
    comment_count: 0,
  };
}

async function renderFeed(headerRight?: React.ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  await render(
    <QueryClientProvider client={client}>
      <FeedScreen headerRight={headerRight} />
    </QueryClientProvider>,
  );
  return client;
}

beforeAll(() => i18n.changeLanguage('ca'));
beforeEach(() => {
  jest.clearAllMocks();
  rpc.mockReset();
});

it('loads the first page of the feed', async () => {
  rpc.mockResolvedValueOnce({ data: [row(1), row(2)], error: null });
  await renderFeed();
  expect(await screen.findByText('Beer 1')).toBeOnTheScreen();
  expect(rpc).toHaveBeenCalledWith('get_feed', { max: 20 });
});

it('loads the next page from the last post when reaching the end', async () => {
  const first = Array.from({ length: 20 }, (_, i) => row(i + 1));
  rpc
    .mockResolvedValueOnce({ data: first, error: null })
    .mockResolvedValueOnce({ data: [row(21)], error: null });
  await renderFeed();
  await screen.findByText('Beer 1');
  await fireEvent(screen.getByTestId('feed-list'), 'onEndReached');
  await waitFor(() =>
    expect(rpc).toHaveBeenLastCalledWith('get_feed', {
      max: 20,
      before_created_at: row(20).created_at,
      before_id: 'p20',
    }),
  );
});

it('does not ask for more after a short page', async () => {
  rpc.mockResolvedValueOnce({ data: [row(1)], error: null });
  await renderFeed();
  await screen.findByText('Beer 1');
  await fireEvent(screen.getByTestId('feed-list'), 'onEndReached');
  expect(rpc).toHaveBeenCalledTimes(1);
});

it('refreshes from the top when pulled', async () => {
  rpc
    .mockResolvedValueOnce({ data: [row(2)], error: null })
    .mockResolvedValueOnce({ data: [row(1), row(2)], error: null });
  await renderFeed();
  await screen.findByText('Beer 2');
  await fireEvent(screen.getByTestId('feed-list'), 'onRefresh');
  expect(await screen.findByText('Beer 1')).toBeOnTheScreen();
  expect(rpc).toHaveBeenLastCalledWith('get_feed', { max: 20 });
});

it('refreshes when posts change (publish, edit, delete, friendships, blocks)', async () => {
  rpc
    .mockResolvedValueOnce({ data: [row(2)], error: null })
    .mockResolvedValueOnce({ data: [row(1), row(2)], error: null });
  const client = await renderFeed();
  await screen.findByText('Beer 2');
  await client.invalidateQueries({ queryKey: ['posts'] });
  expect(await screen.findByText('Beer 1')).toBeOnTheScreen();
});

it('shows what goes above the feed (the bell)', async () => {
  rpc.mockResolvedValueOnce({ data: [row(1)], error: null });
  await renderFeed(<Text>bell</Text>);
  expect(await screen.findByText('Beer 1')).toBeOnTheScreen();
  expect(screen.getByText('bell')).toBeOnTheScreen();
});

it('keeps it above an empty feed too', async () => {
  rpc.mockResolvedValueOnce({ data: [], error: null });
  await renderFeed(<Text>bell</Text>);
  expect(await screen.findByText(t('feed.empty.title'))).toBeOnTheScreen();
  expect(screen.getByText('bell')).toBeOnTheScreen();
});

describe('states', () => {
  it('invites me to add friends when the feed is empty', async () => {
    rpc.mockResolvedValueOnce({ data: [], error: null });
    await renderFeed();
    expect(await screen.findByText(t('feed.empty.title'))).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: t('feed.empty.findFriends') }));
    expect(router.push).toHaveBeenCalledWith('/friends');
  });

  it('offers to retry when it cannot load', async () => {
    rpc
      .mockResolvedValueOnce({ data: null, error: new Error('offline') })
      .mockResolvedValueOnce({ data: [row(1)], error: null });
    await renderFeed();
    await fireEvent.press(await screen.findByRole('button', { name: t('common.retry') }));
    expect(await screen.findByText('Beer 1')).toBeOnTheScreen();
  });

  it('says it is loading', async () => {
    rpc.mockReturnValueOnce(new Promise(() => {}));
    await renderFeed();
    expect(screen.getByText(t('common.loading'))).toBeOnTheScreen();
  });
});
