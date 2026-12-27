import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import { i18n } from '@/shared/i18n';
import { supabase } from '@/shared/lib/supabase';

import { PostReactions } from '..';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('@/shared/lib/supabase', () => ({
  supabase: {
    rpc: jest.fn(),
    storage: { from: () => ({ getPublicUrl: (p: string) => ({ data: { publicUrl: `https://cdn/${p}` } }) }) },
  },
}));

const t = (key: string, options?: object) => i18n.t(key as never, options as never) as unknown as string;
const rpc = supabase.rpc as jest.Mock;

beforeAll(() => i18n.changeLanguage('ca'));
beforeEach(() => {
  jest.clearAllMocks();
  rpc.mockImplementation(async (fn: string) => {
    if (fn === 'post_reaction_summary')
      return { data: [{ reaction_counts: { cheers: 1, fire: 1 }, my_reaction: 'fire' }], error: null };
    if (fn === 'post_reactions')
      return {
        data: [
          {
            id: 'user-b',
            username: 'bea',
            display_name: 'Bea',
            avatar_path: null,
            type: 'cheers',
            reacted_at: '2026-11-28T10:00:00Z',
          },
          {
            id: 'user-a',
            username: 'anna',
            display_name: null,
            avatar_path: null,
            type: 'fire',
            reacted_at: '2026-11-28T09:00:00Z',
          },
        ],
        error: null,
      };
    return { data: null, error: null };
  });
});

async function renderReactions() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  await render(
    <QueryClientProvider client={client}>
      <PostReactions postId="p1" />
    </QueryClientProvider>,
  );
}

it('shows the post reactions with mine selected', async () => {
  await renderReactions();
  expect(await screen.findByText('🔥')).toBeOnTheScreen();
  expect(screen.getByText('2')).toBeOnTheScreen();
});

it('lists who reacted and how, and opens their profile', async () => {
  await renderReactions();
  await fireEvent.press(await screen.findByRole('button', { name: t('feed.reactions.who', { count: 2 }) }));
  expect(await screen.findByText('Bea')).toBeOnTheScreen();
  expect(screen.getByText('anna')).toBeOnTheScreen();
  expect(rpc).toHaveBeenCalledWith('post_reactions', { post_id: 'p1' });
  await fireEvent.press(screen.getByText('Bea'));
  expect(router.push).toHaveBeenCalledWith('/user/user-b');
  // The sheet covers pushed screens on iOS, so it has to close.
  expect(screen.queryByText('Bea')).toBeNull();
});
