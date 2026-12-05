import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { i18n } from '@/shared/i18n';
import { supabase } from '@/shared/lib/supabase';

import { AchievementsScreen, NewAchievementsSheet } from '..';

jest.mock('@/shared/lib/supabase', () => ({ supabase: { rpc: jest.fn() } }));

const t = (key: string, options?: object) => i18n.t(key as never, options as never) as unknown as string;
const rpc = supabase.rpc as jest.Mock;

const list = [
  {
    code: 'first_beer',
    metric: 'posts',
    icon: '🍺',
    prestige: false,
    threshold: 1,
    value: 1,
    unlocked_at: '2026-12-01T10:00:00Z',
  },
  {
    code: 'unique_50',
    metric: 'unique_beers',
    icon: '🎯',
    prestige: false,
    threshold: 50,
    value: 10,
    unlocked_at: null,
  },
  {
    code: 'unique_10_v',
    metric: 'unique_beers',
    icon: '🥉',
    prestige: true,
    threshold: 10,
    value: 3,
    unlocked_at: null,
  },
];

async function renderUi(ui: React.ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  await render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

beforeAll(() => i18n.changeLanguage('ca'));
beforeEach(() => {
  jest.clearAllMocks();
  rpc.mockImplementation(async (fn: string) => {
    if (fn === 'user_achievement_list') return { data: list, error: null };
    if (fn === 'unseen_achievements')
      return { data: [{ code: 'first_beer', icon: '🍺', unlocked_at: '2026-12-01T10:00:00Z' }], error: null };
    return { data: null, error: null };
  });
});

it('shows how many are unlocked, with the progress of the locked ones', async () => {
  await renderUi(<AchievementsScreen userId="u1" />);
  expect(await screen.findByText(t('achievements.unlocked', { count: 1, total: 3 }))).toBeOnTheScreen();
  expect(screen.getByText(t('achievements.items.first_beer'))).toBeOnTheScreen();
  expect(screen.getByText(t('achievements.metric.unique_beers', { count: 50 }))).toBeOnTheScreen();
  expect(screen.getByText('10 / 50')).toBeOnTheScreen();
  expect(rpc).toHaveBeenCalledWith('user_achievement_list', { user_id: 'u1' });
});

it('says when only verified beers count', async () => {
  await renderUi(<AchievementsScreen userId="u1" />);
  expect(await screen.findByText(t('achievements.verifiedOnly'))).toBeOnTheScreen();
});

it("tells me when I can't see someone's achievements", async () => {
  rpc.mockResolvedValue({ data: [], error: null });
  await renderUi(<AchievementsScreen userId="u2" />);
  expect(await screen.findByText(t('achievements.private'))).toBeOnTheScreen();
});

it('announces new achievements and marks them as seen', async () => {
  await renderUi(<NewAchievementsSheet />);
  expect(await screen.findByText(t('achievements.new', { count: 1 }))).toBeOnTheScreen();
  expect(screen.getByText(t('achievements.items.first_beer'))).toBeOnTheScreen();
  fireEvent.press(screen.getByText(t('achievements.newClose')));
  await waitFor(() => expect(rpc).toHaveBeenCalledWith('mark_achievements_seen'));
});

it('shows nothing when there is nothing new', async () => {
  rpc.mockResolvedValue({ data: [], error: null });
  await renderUi(<NewAchievementsSheet />);
  await waitFor(() => expect(rpc).toHaveBeenCalledWith('unseen_achievements'));
  expect(screen.queryByText(t('achievements.newClose'))).toBeNull();
});
