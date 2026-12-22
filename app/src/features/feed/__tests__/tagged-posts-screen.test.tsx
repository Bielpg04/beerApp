import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import { i18n } from '@/shared/i18n';
import { supabase } from '@/shared/lib/supabase';

import { TaggedPostsLink, TaggedPostsScreen } from '..';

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
const row = {
  id: 'p1',
  author_id: 'user-a',
  author_username: 'anna',
  author_display_name: 'Anna',
  author_avatar_path: null,
  beer_id: 'b',
  beer_name: 'Moritz',
  beer_brand: 'Moritz',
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
  tagged: [],
};

async function renderUi(ui: React.ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  await render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

beforeAll(() => i18n.changeLanguage('ca'));
beforeEach(() => {
  jest.clearAllMocks();
  rpc.mockReset();
});

it('lists the posts I am tagged in', async () => {
  rpc.mockResolvedValueOnce({ data: [row], error: null });
  await renderUi(<TaggedPostsScreen />);
  expect(await screen.findByText('Moritz')).toBeOnTheScreen();
  expect(rpc).toHaveBeenCalledWith('my_tagged_posts', { max: 20 });
});

it('says when nobody has tagged me', async () => {
  rpc.mockResolvedValueOnce({ data: [], error: null });
  await renderUi(<TaggedPostsScreen />);
  expect(await screen.findByText(t('feed.tagged.empty'))).toBeOnTheScreen();
});

it('links to it from my profile', async () => {
  await renderUi(<TaggedPostsLink />);
  await fireEvent.press(screen.getByRole('button', { name: t('feed.tagged.title') }));
  expect(router.push).toHaveBeenCalledWith('/tagged');
});
