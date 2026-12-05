import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';

import { i18n } from '@/shared/i18n';
import { supabase } from '@/shared/lib/supabase';

import { HistoryScreen } from '..';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
const mockCreateSignedUrls = jest.fn(async (paths: string[]) => ({
  data: paths.map((path) => ({ path, signedUrl: 'https://s' })),
  error: null,
}));
jest.mock('@/shared/lib/supabase', () => ({
  supabase: { rpc: jest.fn(), storage: { from: () => ({ createSignedUrls: mockCreateSignedUrls }) } },
}));

const t = (key: string, options?: object) => i18n.t(key as never, options as never) as unknown as string;
const rpc = supabase.rpc as jest.Mock;
const row = (n: number, consumedAt: string, extra: object = {}) => ({
  id: `p${n}`,
  beer_id: `b${n}`,
  beer_name: `Beer ${n}`,
  beer_brand: 'Brand',
  beer_image_thumb_url: null,
  serving: 'tap',
  volume_ml: null,
  consumed_at: consumedAt,
  publish_to_feed: true,
  is_retroactive: false,
  venue_id: null,
  venue_name: null,
  photo_thumb_path: null,
  tagged: [],
  ...extra,
});

async function renderHistory() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  await render(
    <QueryClientProvider client={client}>
      <HistoryScreen now={new Date('2026-12-05T12:00:00Z')} />
    </QueryClientProvider>,
  );
}

beforeAll(() => i18n.changeLanguage('ca'));
beforeEach(() => {
  jest.clearAllMocks();
  rpc.mockReset();
  rpc.mockImplementation(async (fn: string) =>
    fn === 'my_history'
      ? {
          data: [
            row(1, '2026-12-01T20:00:00Z', {
              venue_id: 'v1',
              venue_name: 'Bar Marsella',
              tagged: [{ id: 'f1', username: 'bea', display_name: 'Bea', avatar_path: null }],
            }),
            row(2, '2026-11-10T20:00:00Z', { publish_to_feed: false }),
          ],
          error: null,
        }
      : { data: [], error: null },
  );
});

it('lists all my posts grouped by month', async () => {
  await renderHistory();
  expect(await screen.findByText('Beer 1')).toBeOnTheScreen();
  expect(screen.getByText('Beer 2')).toBeOnTheScreen();
  expect(screen.getByRole('header', { name: /desembre/i })).toBeOnTheScreen();
  expect(screen.getByRole('header', { name: /novembre/i })).toBeOnTheScreen();
  expect(screen.getByText(t('posts.notOnFeed'))).toBeOnTheScreen();
  expect(rpc).toHaveBeenCalledWith('my_history', { max: 30 });
});

it('filters by period', async () => {
  await renderHistory();
  await screen.findByText('Beer 1');
  await fireEvent.press(screen.getByRole('button', { name: t('posts.history.thisMonth') }));
  await waitFor(() =>
    expect(rpc).toHaveBeenLastCalledWith('my_history', { max: 30, since: '2026-12-01T00:00:00.000Z' }),
  );
});

it('filters by a venue or a friend seen in my history', async () => {
  await renderHistory();
  await screen.findByText('Beer 1');
  await fireEvent.press(screen.getByRole('button', { name: t('posts.history.venue') }));
  await fireEvent.press(await screen.findByRole('button', { name: 'Bar Marsella' }));
  await waitFor(() => expect(rpc).toHaveBeenLastCalledWith('my_history', { max: 30, venue: 'v1' }));
  await fireEvent.press(screen.getByRole('button', { name: t('posts.history.friend') }));
  await fireEvent.press(await screen.findByRole('button', { name: 'Bea' }));
  await waitFor(() =>
    expect(rpc).toHaveBeenLastCalledWith('my_history', { max: 30, venue: 'v1', friend: 'f1' }),
  );
});

it('opens a post', async () => {
  await renderHistory();
  await fireEvent.press(await screen.findByText('Beer 2'));
  expect(router.push).toHaveBeenCalledWith('/post/p2');
});

it('says when nothing matches', async () => {
  rpc.mockResolvedValue({ data: [], error: null });
  await renderHistory();
  expect(await screen.findByText(t('posts.history.empty'))).toBeOnTheScreen();
});
