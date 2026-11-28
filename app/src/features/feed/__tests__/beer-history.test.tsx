import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import { i18n } from '@/shared/i18n';
import { supabase } from '@/shared/lib/supabase';

import { BeerHistory } from '..';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('@/shared/lib/supabase', () => ({
  supabase: {
    rpc: jest.fn(),
    storage: { from: () => ({ getPublicUrl: (p: string) => ({ data: { publicUrl: `https://cdn/${p}` } }) }) },
  },
}));

const t = (key: string, options?: object) => i18n.t(key as never, options as never) as unknown as string;
const rpc = supabase.rpc as jest.Mock;

async function renderHistory() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  await render(
    <QueryClientProvider client={client}>
      <BeerHistory beerId="beer-1" />
    </QueryClientProvider>,
  );
}

beforeAll(() => i18n.changeLanguage('ca'));
beforeEach(() => jest.clearAllMocks());

it('says how many times I drank it and which friends did', async () => {
  rpc.mockResolvedValue({
    data: [
      {
        my_count: 3,
        friends: [{ id: 'user-c', username: 'carla', display_name: 'Carla', avatar_path: null, count: 2 }],
      },
    ],
    error: null,
  });
  await renderHistory();
  expect(await screen.findByText(t('feed.history.mine', { count: 3 }))).toBeOnTheScreen();
  expect(screen.getByText('Carla')).toBeOnTheScreen();
  expect(screen.getByText(t('feed.history.times', { count: 2 }))).toBeOnTheScreen();
  expect(rpc).toHaveBeenCalledWith('beer_history', { beer_id: 'beer-1' });
  await fireEvent.press(screen.getByText('Carla'));
  expect(router.push).toHaveBeenCalledWith('/user/user-c');
});

it('says when I have not drunk it and no friend has', async () => {
  rpc.mockResolvedValue({ data: [{ my_count: 0, friends: [] }], error: null });
  await renderHistory();
  expect(await screen.findByText(t('feed.history.never'))).toBeOnTheScreen();
  expect(screen.queryByText(t('feed.history.friends'))).toBeNull();
});
