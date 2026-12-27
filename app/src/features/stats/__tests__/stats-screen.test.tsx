import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import { i18n } from '@/shared/i18n';
import { supabase } from '@/shared/lib/supabase';

import { GroupBeersScreen, StatsScreen } from '..';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('@/shared/lib/supabase', () => ({ supabase: { rpc: jest.fn() } }));

const t = (key: string, options?: object) => i18n.t(key as never, options as never) as unknown as string;
const rpc = supabase.rpc as jest.Mock;
const stats = {
  posts: 4,
  unique_beers: 3,
  liters: 1.6,
  countries: 2,
  styles: 2,
  breweries: 2,
  venues: 1,
  days: { '2026-12-01': 2, '2026-12-02': 1 },
  longest_streak: 3,
  current_streak: 1,
  weekdays: { '1': 2, '2': 2 },
  hours: { '20': 3, '12': 1 },
  top_beers: [{ id: 'b1', name: 'Estrella', brand: 'Damm', count: 2 }],
  top_venues: [{ id: 'v1', name: 'Bar Marsella', count: 2 }],
  companion: { id: 'u2', username: 'bea', display_name: 'Bea', count: 2 },
  visited_venues: [{ id: 'v1', name: 'Bar Marsella', count: 2, lng: 2.17, lat: 41.38 }],
};

async function renderUi(ui: React.ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  await render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

beforeAll(() => i18n.changeLanguage('ca'));
beforeEach(() => {
  jest.clearAllMocks();
  rpc.mockImplementation(async (fn: string, args: { dimension?: string }) => {
    if (fn === 'get_user_stats') return { data: stats, error: null };
    if (fn === 'catalog_progress') {
      if (args.dimension === 'total')
        return { data: [{ key: 'total', label: 'total', drunk: 3, total: 8911 }], error: null };
      if (args.dimension === 'brewery')
        return { data: [{ key: 'br1', label: 'Damm', drunk: 2, total: 40 }], error: null };
      if (args.dimension === 'country')
        return { data: [{ key: 'BE', label: 'BE', drunk: 1, total: 175 }], error: null };
      return { data: [], error: null };
    }
    if (fn === 'catalog_group_beers')
      return {
        data: [
          { id: 'b1', name: 'Estrella', brand: 'Damm', drunk: true },
          { id: 'b2', name: 'Inedit', brand: 'Damm', drunk: false },
        ],
        error: null,
      };
    return { data: null, error: null };
  });
});

it('shows the basics', async () => {
  await renderUi(<StatsScreen userId="u1" now={new Date('2026-12-05T12:00:00Z')} />);
  expect(await screen.findByText(t('stats.basics.posts', { count: 4 }))).toBeOnTheScreen();
  expect(screen.getByText(t('stats.basics.uniqueBeers', { count: 3 }))).toBeOnTheScreen();
  expect(screen.getByText(t('stats.basics.liters', { value: '1,6' }))).toBeOnTheScreen();
  expect(rpc).toHaveBeenCalledWith('get_user_stats', expect.objectContaining({ user_id: 'u1' }));
});

it('shows the share of the catalog and opens a group', async () => {
  await renderUi(<StatsScreen userId="u1" now={new Date('2026-12-05T12:00:00Z')} />);
  expect(await screen.findByText(t('stats.catalog.total', { drunk: 3, total: '8.911' }))).toBeOnTheScreen();
  await fireEvent.press(await screen.findByRole('button', { name: 'Damm, 2/40' }));
  expect(router.push).toHaveBeenCalledWith('/stats/group?user=u1&dimension=brewery&key=br1&label=Damm');
});

it('names the countries without Intl.DisplayNames, which Hermes lacks', async () => {
  const displayNames = jest.spyOn(Intl, 'DisplayNames').mockImplementation(() => {
    throw new TypeError('undefined is not a constructor');
  });
  await renderUi(<StatsScreen userId="u1" now={new Date('2026-12-05T12:00:00Z')} />);
  expect(await screen.findByText('Bèlgica')).toBeOnTheScreen();
  displayNames.mockRestore();
});

it('draws the calendar, streaks, tops and the usual companion', async () => {
  await renderUi(<StatsScreen userId="u1" now={new Date('2026-12-05T12:00:00Z')} />);
  expect(
    await screen.findByLabelText(t('stats.calendar.day', { date: '2026-12-01', count: 2 })),
  ).toBeOnTheScreen();
  expect(screen.getByText(t('stats.streaks.longest', { count: 3 }))).toBeOnTheScreen();
  expect(screen.getByText('Estrella')).toBeOnTheScreen();
  expect(screen.getByText(t('stats.companion', { name: 'Bea', count: 2 }))).toBeOnTheScreen();
});

it('says when the stats are private', async () => {
  rpc.mockResolvedValue({ data: null, error: null });
  await renderUi(<StatsScreen userId="u9" />);
  expect(await screen.findByText(t('stats.private'))).toBeOnTheScreen();
});

it('lists a group with what I drank', async () => {
  await renderUi(<GroupBeersScreen userId="u1" dimension="brewery" groupKey="br1" label="Damm" />);
  expect(await screen.findByText('Estrella')).toBeOnTheScreen();
  expect(screen.getByLabelText(t('stats.group.drunk', { name: 'Estrella' }))).toBeOnTheScreen();
  expect(screen.getByLabelText(t('stats.group.notYet', { name: 'Inedit' }))).toBeOnTheScreen();
  await fireEvent.press(screen.getByText('Inedit'));
  expect(router.push).toHaveBeenCalledWith('/beer/b2');
});
